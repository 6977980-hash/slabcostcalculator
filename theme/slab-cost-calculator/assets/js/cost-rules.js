/**
 * SHARED COST RULES
 * Rules that more than one calculator script uses, kept in one place so two
 * tools can never answer the same question differently: the supplier order
 * step, truckloads and delivery fees, the rebar layout, thickened edges, and the contractor
 * bid benchmark with its verdicts. Figures come from inc/site-data.php
 * (window.SLAB_DATA); the PHP twins are Slab_Data::order_step(),
 * Slab_Data::rebar_grid(), Slab_Data::edge_ft3() and inc/quote-checker.php.
 */
(function () {
  'use strict';

  const SD = window.SLAB_DATA || {};
  const sd = (key, fallback) => (SD[key] !== undefined && SD[key] !== null ? SD[key] : fallback);
  const cents = (n) => Math.round(n * 100) / 100;

  /** Yards needed, rounded up to the step plants sell in. */
  function orderVolume(yd) {
    const step = sd('orderStepYd', 0.25);
    return Math.ceil(yd / step - 1e-9) * step;
  }

  /** Truckloads for an order. */
  function truckLoads(orderYd, capacityYd) {
    const cap = capacityYd > 0 ? capacityYd : sd('truckCapacityYd', [8, 10])[0];
    return orderYd > 0 ? Math.ceil(orderYd / cap - 1e-9) : 0;
  }

  /**
   * Ready-mix delivery for a pour. o.fee is the whole project's charge
   * unless o.perLoad is on; only then is it multiplied by the truckloads,
   * with o.shortFee added when the order is under o.minYd.
   */
  function delivery(requiredYd, o) {
    const orderYd = orderVolume(requiredYd);
    const loads = truckLoads(orderYd, o.capacityYd);
    const short = !!o.perLoad && orderYd > 0 && orderYd < o.minYd - 1e-9;
    return {
      orderYd: orderYd,
      loads: loads,
      fee: o.perLoad ? o.fee * loads : o.fee,
      shortFee: short ? o.shortFee : 0
    };
  }

  /**
   * Bar positions (ft) across one side of a slab: the first and last bars sit
   * one edge cover in, and the bars between are never further apart than the
   * spacing. Empty when the side has no room for bars.
   */
  function barPositions(spanFt, spacingFt, coverFt) {
    const usable = spanFt - 2 * coverFt;
    if (usable <= 0) return [];
    const gaps = Math.ceil(usable / spacingFt - 1e-9);
    const out = [];
    for (let i = 0; i <= gaps; i++) out.push(coverFt + usable * i / gaps);
    return out;
  }

  /**
   * Net ft³ a thickened edge adds under a slab: a ring one edge-width wide,
   * from the slab's underside down to the edge depth (measured from the top
   * of the slab). With `sloped`, the inner side of the trench rises at 45°
   * instead of standing upright, which adds a wedge all the way round. PHP
   * twin for the upright case: Slab_Data::edge_ft3().
   */
  function edgeVolume(lengthFt, widthFt, thicknessIn, depthIn, edgeWidthIn, sloped) {
    const ew = edgeWidthIn / 12;
    const drop = Math.max(0, depthIn - thicknessIn) / 12;
    const inL = Math.max(0, lengthFt - 2 * ew);
    const inW = Math.max(0, widthFt - 2 * ew);
    const ring = (lengthFt * widthFt - inL * inW) * drop;
    if (!sloped || inL * inW <= 0) return ring;
    // On a narrow slab the two slopes meet before the full height; above that
    // point the whole inside is concrete.
    const h = Math.min(drop, inL / 2, inW / 2);
    return ring + (inL + inW) * h * h - 4 * h * h * h / 3 + inL * inW * (drop - h);
  }

  // Verdicts, cheapest first. Labels come from Slab_Data so the page text and
  // both quote tools use the same words.
  const LABELS = sd('bidLabels', {
    low: 'Below non-labor costs: check the scope',
    great: 'Below our estimate',
    fair: 'Within our estimate',
    premium: 'Above our estimate',
    over: 'Well above: ask for a breakdown'
  });
  const BID_TIERS = ['low', 'great', 'fair', 'premium', 'over'].map(key => ({ key: key, label: LABELS[key], cls: 'tier-' + key }));

  /**
   * The modelled estimate a contractor's price is compared with, from one
   * calculator result (see computeEstimate() in primary-calculator.js):
   * every non-labor line at the calculator's prices, plus labor at the
   * standard rate for the location. The finish counts even when the visitor
   * said their labor price covers it, because the contractor still does it.
   * Contractor markup and contingency are not part of it. `extra` adds a
   * cost the calculator has no line for (a permit).
   */
  function bidBenchmark(r, extra) {
    const ct = r.categoryTotals;
    const index = (r.meta.region && r.meta.region.index) || 1;
    const labor = r.dimensions.areaSqFt * sd('laborPerSqFt', 5) * index;
    const finish = r.detail.finishing;
    const cats = {
      material: ct.material + ct.reinforce,
      labor: labor,
      base: ct.base + ct.forms,
      other: ct.other + (finish.value - finish.cost) + (extra || 0)
    };
    const nonLabor = cats.material + cats.base + cats.other;
    const direct = nonLabor + labor;
    const high = direct * (1 + sd('overheadProfit', 0.25));
    // Limits in whole cents, so a quote typed to the cent lands on the side
    // the printed limit suggests.
    return { cats: cats, nonLabor: cents(nonLabor), direct: cents(direct), high: cents(high), over: cents(high * 1.30) };
  }

  /** The verdict for a price against a benchmark. */
  function gradeBid(price, b) {
    if (price < b.nonLabor) return BID_TIERS[0];
    if (price <= b.direct) return BID_TIERS[1];
    if (price <= b.high) return BID_TIERS[2];
    if (price <= b.over) return BID_TIERS[3];
    return BID_TIERS[4];
  }

  window.SlabRules = { edgeVolume, orderVolume, truckLoads, delivery, barPositions, BID_TIERS, bidBenchmark, gradeBid };
})();
