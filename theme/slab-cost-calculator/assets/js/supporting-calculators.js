/**
 * SUPPORTING CONCRETE CALCULATORS SUITE
 * Handles standalone specialized calculations across the topical authority network.
 */

(function () {
  'use strict';

  // Site-wide figures from inc/site-data.php (window.SLAB_DATA).
  const SD = window.SLAB_DATA || {};
  const sd = (key, fallback) => (SD[key] !== undefined && SD[key] !== null ? SD[key] : fallback);

  // Number field reader that keeps a typed 0 (parseFloat(x) || def would
  // turn 0% waste into 10% and 0" into 4"). Blank gives def; negatives clamp to 0.
  function numOr(el, def) {
    const v = el ? parseFloat(el.value) : NaN;
    return Number.isFinite(v) ? Math.max(0, v) : def;
  }

  // Field rules shared by the tools below (see assets/js/input-checks.js).
  const Check = window.SlabInput;
  const Rules = window.SlabRules; // assets/js/cost-rules.js
  const RULES = {
    side: (label) => ({ label: label, min: 0.1, max: 10000, unit: 'ft' }),
    area: (label) => ({ label: label, min: 0.1, max: 10000000, unit: 'sq ft' }),
    // A slab that gets priced or formed: the main calculator's limits.
    slabThick: { label: 'Thickness', min: 1, max: 48, unit: 'inches' },
    // Volume-only tools also cover thin overlays and deep pours.
    anyThick: { label: 'Thickness', min: 0.1, max: 120, unit: 'inches' },
    waste: { label: 'Waste', max: 100, unit: '%' },
    price: (label) => ({ label: label, money: true }),
    count: (label, max) => ({ label: label, min: 1, max: max, int: true })
  };

  // Wraps a tool's calculation: it only runs when every field passes its
  // rule. Otherwise each wrong field gets a message and all results show a
  // dash, so nothing on the page looks like an answer. getPairs returns
  // [field, rule] pairs; `keep` lists result ids that never change.
  function guarded(el, getPairs, calc, keep) {
    const outputs = Array.from(el.querySelectorAll('[id*="-out-"]')).filter(o => !keep || keep.indexOf(o.id) === -1);
    return () => {
      if (!Check.checkFields(getPairs()).length) {
        calc();
        return;
      }
      outputs.forEach(o => {
        o.textContent = o.classList.contains('quantity-card-value') ? '–' : '';
        o.classList.remove('calc-field-warn');
      });
    };
  }

  // Whole-unit round up without float noise (52.8 / 0.6 = 88.00000000000001).
  function ceilCount(x) {
    return Math.ceil(parseFloat(x.toFixed(6)));
  }

  document.addEventListener('DOMContentLoaded', () => {
    // 1. Concrete Volume Calculator
    initVolumeCalculator();
    
    // 2. Concrete Bags Calculator
    initBagsCalculator();

    // 3. Concrete Rebar & Wire Mesh Calculator
    initRebarCalculator();

    // 4. Concrete Footing & Pier Calculator
    initFootingCalculator();
    initEdgeCalculator();

    // 4b. Concrete Weight Calculator
    initWeightCalculator();

    // 5. Gravel Base / Sub-base Calculator
    initGravelCalculator();

    // 6. Concrete Removal & Demolition Cost Calculator
    initRemovalCalculator();

    // 7. Concrete Labor Cost Calculator
    initLaborCalculator();

    // 9. Single-purpose tools (Phase 5)
    initYardCalculator();
    initReadyMixCalculator();
    initMixCalculator();
    initWasteCalculator();
    initMeshCalculator();
    initFormCalculator();

    // 10. Phase 6 tools
    initFencePostCalculator();
    initStepsCalculator();
    initBreakEvenCalculator();
    initQuoteCompare();

    // 8. General Interactive Sliders / Inputs
    initSupportingInputs();
  });

  // 1. VOLUME CALCULATOR: rectangle, L-shape, U-shape or separate rectangles
  function initVolumeCalculator() {
    const el = document.getElementById('subcalc-volume');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const shape = q('vol-shape');
    const len = q('vol-length');
    const wid = q('vol-width');
    const thk = q('vol-thick');
    const cutL = q('vol-cut-length');
    const cutW = q('vol-cut-width');
    const extra = [2, 3, 4].map(n => [q('vol-s' + n + '-length'), q('vol-s' + n + '-width'), n]);
    const kind = () => (shape ? shape.value : 'rect');

    // What the shared fields are called for each shape.
    const LABELS = {
      rect: ['Length', 'Width'],
      l: ['Overall length', 'Overall width', 'Cut-out length', 'Cut-out width'],
      u: ['Overall length', 'Overall width', 'Opening width', 'Opening depth'],
      sections: ['Section 1 length', 'Section 1 width']
    };

    function showShape() {
      const k = kind();
      const names = LABELS[k];
      const isCut = k === 'l' || k === 'u';
      setText(q('vol-length-label'), names[0]);
      setText(q('vol-width-label'), names[1]);
      if (isCut) {
        setText(q('vol-cut-length-label'), names[2]);
        setText(q('vol-cut-width-label'), names[3]);
      }
      q('vol-row-cut').hidden = !isCut;
      q('vol-row-sections').hidden = k !== 'sections';
      setText(q('vol-shape-note'), {
        rect: '',
        l: 'Measure the full length and width as if it were a plain rectangle, then the missing corner.',
        u: 'Measure the full length and width as if it were a plain rectangle, then the open part. The opening width runs along the length.',
        sections: 'Split the slab into rectangles that do not overlap. Leave the ones you do not need blank.'
      }[k]);
    }

    function calc() {
      const k = kind();
      const l = numOr(len, 0);
      const w = numOr(wid, 0);
      let area = l * w;
      let edge = 2 * (l + w);
      if (k === 'l' || k === 'u') {
        const a = numOr(cutL, 0);
        const b = numOr(cutW, 0);
        area -= a * b;
        // Cutting a corner out leaves the outline as long as it was; an
        // opening in one side adds its two inner sides.
        if (k === 'u') edge += 2 * b;
        drawShape(q('vol-sketch'), k, l, w, a, b);
      } else if (k === 'sections') {
        extra.forEach(s => { area += numOr(s[0], 0) * numOr(s[1], 0); });
        edge = null;
      }
      q('vol-sketch').hidden = k !== 'l' && k !== 'u';
      const cuft = area * numOr(thk, 0) / 12;
      const cuyd = cuft / 27;
      const needed = cuyd * (1 + wastePct() / 100);
      setText(q('vol-out-cuft'), cuft.toFixed(2) + ' ft³');
      setText(q('vol-out-cuyd'), cuyd.toFixed(2) + ' yd³');
      setText(q('vol-out-cum'), (cuft * 0.0283168).toFixed(2) + ' m³');
      setText(q('vol-out-order'), 'With ' + wastePct() + '% waste: ' + needed.toFixed(2) + ' yd³. Order ' + Rules.orderVolume(needed).toFixed(2) + ' yd³');
      setText(q('vol-out-area'), fmtNum(area, 1) + ' sq ft');
      setText(q('vol-out-edge'), edge === null ? 'All sections added together' : 'Outside edge: ' + fmtNum(edge, 1) + ' ft');
    }

    function pairs() {
      const k = kind();
      const names = LABELS[k];
      const out = [[len, RULES.side(names[0])], [wid, RULES.side(names[1])], [thk, RULES.anyThick]];
      if (k === 'l' || k === 'u') {
        // A cut-out as long or as wide as the slab would leave another shape.
        const below = (side) => Math.max(0.1, numOr(side, 10000) - 0.1);
        out.push([cutL, { label: names[2], min: 0.1, max: below(len), unit: 'ft' }]);
        out.push([cutW, { label: names[3], min: 0.1, max: below(wid), unit: 'ft' }]);
      } else if (k === 'sections') {
        // A section is either blank or complete.
        extra.forEach(s => {
          const used = Check.read(s[0]) !== null || Check.read(s[1]) !== null;
          ['length', 'width'].forEach((side, i) => {
            const rule = RULES.side('Section ' + s[2] + ' ' + side);
            out.push([s[i], used ? rule : Object.assign(rule, { blank: 0 })]);
          });
        });
      }
      return out;
    }

    const run = guarded(el, pairs, calc);
    const update = () => {
      showShape();
      // guarded() leaves the sketch alone, so an old one must not stay beside
      // a field that needs fixing.
      q('vol-sketch').hidden = true;
      run();
    };
    bind([shape, len, wid, thk, cutL, cutW].concat(...extra.map(s => [s[0], s[1]])), update);
  }

  // Outline of an L or U slab, to scale, with the cut-out dashed.
  function drawShape(box, kind, l, w, a, b) {
    if (!box) return;
    const W = 420, H = 230, padX = 70, padTop = 16, padBottom = 34;
    const scale = Math.min((W - 2 * padX) / l, (H - padTop - padBottom) / w);
    const sw = l * scale, sh = w * scale, ca = a * scale, cb = b * scale;
    const x0 = (W - sw) / 2, y0 = padTop;
    const cx = kind === 'l' ? x0 + sw - ca : x0 + (sw - ca) / 2;
    const p = (x, y) => x.toFixed(1) + ',' + y.toFixed(1);
    const pts = kind === 'l'
      ? [p(x0, y0), p(cx, y0), p(cx, y0 + cb), p(x0 + sw, y0 + cb), p(x0 + sw, y0 + sh), p(x0, y0 + sh)]
      : [p(x0, y0), p(cx, y0), p(cx, y0 + cb), p(cx + ca, y0 + cb), p(cx + ca, y0), p(x0 + sw, y0), p(x0 + sw, y0 + sh), p(x0, y0 + sh)];
    const text = (x, y, anchor, str) => '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + anchor + '" font-size="13" font-weight="700" fill="#0f172a">' + str + '</text>';
    const name = kind === 'l' ? 'L-shaped' : 'U-shaped';
    const cut = kind === 'l' ? 'cut-out' : 'opening';
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + name + ' slab, ' + fmtNum(l, 1) + ' by ' + fmtNum(w, 1) + ' ft with a ' + fmtNum(a, 1) + ' by ' + fmtNum(b, 1) + ' ft ' + cut + '" font-family="Arial, Helvetica, sans-serif">'
      + '<rect x="' + cx.toFixed(1) + '" y="' + y0 + '" width="' + ca.toFixed(1) + '" height="' + cb.toFixed(1) + '" fill="none" stroke="#64748b" stroke-dasharray="5 4"/>'
      + '<polygon points="' + pts.join(' ') + '" fill="#dbeafe" stroke="#0f172a" stroke-width="2"/>'
      + text(x0 + sw / 2, y0 + sh + 20, 'middle', fmtNum(l, 1) + ' ft')
      + text(x0 - 8, y0 + sh / 2 + 4, 'end', fmtNum(w, 1) + ' ft')
      + '</svg><p class="calc-field-note">Drawn to scale. Dashed: the ' + fmtNum(a, 1) + ' × ' + fmtNum(b, 1) + ' ft ' + cut + ' with no concrete.</p>';
  }

  // 1b. THICKENED EDGE (monolithic slab): /foundation/ and the footing page.
  // Floor plus a deeper ring; sizes come from the visitor, no design advice.
  function initEdgeCalculator() {
    const el = document.getElementById('subcalc-edge');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const [len, wid, thk, width, depth, side, waste] = ['edge-length', 'edge-width', 'edge-thick', 'edge-edge-width', 'edge-depth', 'edge-side', 'edge-waste'].map(q);
    bind([len, wid, thk, width, depth, side, waste], guarded(el, () => {
      const short = Math.min(numOr(len, 10000), numOr(wid, 10000));
      return [
        [len, RULES.side('Slab length')], [wid, RULES.side('Slab width')],
        [thk, Object.assign({}, RULES.slabThick, { label: 'Floor thickness' })],
        // Both edges together cannot be wider than the slab.
        [width, { label: 'Edge width', min: 1, max: Math.max(1, short * 6), unit: 'inches' }],
        [depth, { label: 'Edge depth', min: Math.max(1, numOr(thk, 1)), max: 120, unit: 'inches' }]
      ];
    }, () => {
      const l = numOr(len, 0);
      const w = numOr(wid, 0);
      const t = numOr(thk, 0);
      const f = 1 + numOr(waste, 0) / 100;
      const floorYd = l * w * t / 12 / 27 * f;
      const edgeNet = Rules.edgeVolume(l, w, t, numOr(depth, 0), numOr(width, 0), side.value === 'sloped') / 27;
      const total = floorYd + edgeNet * f;
      const order = Rules.orderVolume(total);
      const trucks = Rules.truckLoads(order);
      const price = sd('readyMixPerYard', 150);
      setText(q('edge-out-total'), total.toFixed(2) + ' yd³');
      setText(q('edge-out-order'), 'Suggested order: ' + order.toFixed(2) + ' yd³, about ' + trucks + (trucks === 1 ? ' truckload' : ' truckloads'));
      setText(q('edge-out-edge'), (edgeNet * f).toFixed(2) + ' yd³');
      setText(q('edge-out-cost'), 'About ' + money0(edgeNet * f * price) + ' of ready-mix at ' + money0(price) + '/yd³');
      setText(q('edge-out-floor'), floorYd.toFixed(2) + ' yd³');
      setText(q('edge-out-bags'), ceilCount(total * 27 / sd('bagYields', { '80': 0.60 })['80']).toLocaleString('en-US') + ' bags');
    }));
  }

  // 2. BAGS CALCULATOR
  function initBagsCalculator() {
    const el = document.getElementById('subcalc-bags');
    if (!el) return;

    const sqft = el.querySelector('#bags-sqft');
    const thk = el.querySelector('#bags-thick');
    const bagSize = el.querySelector('#bags-size');
    const waste = el.querySelector('#bags-waste');
    const outBags = el.querySelector('#bags-out-total');
    const outCost = el.querySelector('#bags-out-cost');
    const bagPrice = el.querySelector('#bags-price');

    // Picking a bag size loads its typical price, unless the visitor typed one.
    let priceTyped = false;
    if (bagPrice && bagSize) {
      bagPrice.addEventListener('input', () => { priceTyped = bagPrice.value !== ''; });
      bagSize.addEventListener('change', () => {
        const typical = sd('bagPrices', {})[bagSize.value];
        if (!priceTyped && typical) bagPrice.value = Number(typical).toFixed(2);
      });
    }

    function calc() {
      const area = numOr(sqft, 0);
      const t = numOr(thk, 4);
      const size = bagSize ? bagSize.value : '80';
      const wPct = numOr(waste, sd('wastePct', 10));
      const price = numOr(bagPrice, sd('bagPrice', 6.50));

      const yields = sd('bagYields', { '80': 0.60, '60': 0.45, '50': 0.375, '40': 0.30 });
      const bagYield = yields[size] || 0.60;

      const cuft = area * (t / 12);
      const withWaste = cuft * (1 + (wPct / 100));
      const count = ceilCount(withWaste / bagYield);
      const cost = count * price;

      if (outBags) outBags.textContent = `${count} bags (${size} lbs each)`;
      if (outCost) outCost.textContent = `$${cost.toFixed(2)}`;
    }
    const update = guarded(el, () => [
      [sqft, RULES.area('Surface area')], [thk, RULES.anyThick], [waste, RULES.waste], [bagPrice, RULES.price('Price per bag')]
    ], calc);

    [sqft, thk, bagSize, waste, bagPrice].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  // 3. REBAR & WIRE MESH CALCULATOR
  function initRebarCalculator() {
    const el = document.getElementById('subcalc-rebar');
    if (!el) return;

    const len = el.querySelector('#rebar-length');
    const wid = el.querySelector('#rebar-width');
    const spacing = el.querySelector('#rebar-spacing'); // inches: 12, 18, 24
    const barLen = el.querySelector('#rebar-bar-length'); // 20ft standard
    const outLinFt = el.querySelector('#rebar-out-linft');
    const outPieces = el.querySelector('#rebar-out-pieces');
    const outChairs = el.querySelector('#rebar-out-chairs');

    function calc() {
      const l = numOr(len, 0);
      const w = numOr(wid, 0);
      const sp = (parseFloat(spacing.value) || 18) / 12; // in feet
      const bLen = parseFloat(barLen ? barLen.value : 20) || 20;

      // Same grid as the calculator's slab blueprint: bars start one edge
      // cover in from each side, chairs at grid intersections about 3-4 ft
      // apart, plus an allowance for lap splices and offcuts.
      const cover = sd('edgeCoverIn', 3) / 12;
      const spIn = sp * 12;
      const xBars = Rules.barPositions(w, sp, cover);
      const yBars = Rules.barPositions(l, sp, cover);
      const totalLinFt = xBars.length * Math.max(0, l - 2 * cover) + yBars.length * Math.max(0, w - 2 * cover);
      const totalWithSplice = totalLinFt * (1 + sd('spliceAllowance', 0.10));
      const pieces = ceilCount(totalWithSplice / bLen);
      const k = Math.max(1, Math.round(42 / spIn));
      const every = (k * spIn) / 12;
      const pick = (arr) => {
        const out = arr.filter((_, i) => i % k === 0);
        if (out.length && out[out.length - 1] !== arr[arr.length - 1] && arr[arr.length - 1] - out[out.length - 1] > every / 2) {
          out.push(arr[arr.length - 1]);
        }
        return out;
      };
      const chairs = pick(yBars).length * pick(xBars).length;

      if (outLinFt) outLinFt.textContent = `${Math.round(totalWithSplice)} linear ft`;
      if (outPieces) outPieces.textContent = `${pieces} bars (${bLen}ft sticks)`;
      if (outChairs) outChairs.textContent = `${chairs} rebar chairs`;
    }
    const update = guarded(el, () => [[len, RULES.side('Length')], [wid, RULES.side('Width')]], calc);

    [len, wid, spacing, barLen].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  // 4. FOOTING CALCULATOR
  function initFootingCalculator() {
    const el = document.getElementById('subcalc-footing');
    if (!el) return;

    const fType = el.querySelector('#footing-type'); // 'continuous' or 'pier'
    const len = el.querySelector('#footing-length');
    const wid = el.querySelector('#footing-width'); // or diameter
    const dep = el.querySelector('#footing-depth');
    const qty = el.querySelector('#footing-qty');
    const waste = el.querySelector('#footing-waste');
    const outYards = el.querySelector('#footing-out-yards');
    const outBags = el.querySelector('#footing-out-bags');

    function calc() {
      const isPier = fType && fType.value === 'pier';
      const l = numOr(len, 0);
      const w = numOr(wid, 0) / 12; // in feet
      const d = numOr(dep, 0) / 12; // in feet
      const count = qty ? numOr(qty, 1) : 1;
      // Optional wastage allowance input (default 10% if the field isn't present)
      const wastePct = waste ? numOr(waste, 0) : 10;
      const wasteFactor = 1 + (wastePct / 100);

      let cuft = 0;
      if (isPier) {
        const radius = w / 2;
        cuft = Math.PI * Math.pow(radius, 2) * d * count;
      } else {
        cuft = l * w * d * count;
      }

      const cuyds = (cuft / 27) * wasteFactor;
      const bags80 = ceilCount((cuft * wasteFactor) / sd('bagYields', { '80': 0.60 })['80']);

      if (outYards) outYards.textContent = `${cuyds.toFixed(2)} cu. yds (w/ ${wastePct}% waste)`;
      if (outBags) outBags.textContent = `${bags80} bags (80 lb)`;
    }
    const update = guarded(el, () => [
      [qty, RULES.count('Quantity', 1000)],
      // Piers have no run length, so that field is not checked for them.
      [len, fType && fType.value === 'pier' ? { label: 'Run length', min: -Infinity, blank: 0 } : RULES.side('Run length')],
      [wid, { label: 'Width / diameter', min: 1, max: 240, unit: 'inches' }],
      [dep, { label: 'Depth / height', min: 1, max: 240, unit: 'inches' }]
    ], calc);

    [fType, len, wid, dep, qty, waste].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  // 4b. WEIGHT CALCULATOR
  function initWeightCalculator() {
    const el = document.getElementById('subcalc-weight');
    if (!el) return;

    const len = el.querySelector('#weight-length');
    const wid = el.querySelector('#weight-width');
    const thk = el.querySelector('#weight-thick');
    const outWetLbs = el.querySelector('#weight-out-wet-lbs');
    const outWetTons = el.querySelector('#weight-out-wet-tons');
    const outDryLbs = el.querySelector('#weight-out-dry-lbs');
    const outKg = el.querySelector('#weight-out-kg');
    const outTonnes = el.querySelector('#weight-out-tonnes');

    // Consistent with the site-wide density constant used by the primary
    // calculator (145 lb/cu ft ≈ 2,322 kg/m³ for normal-weight concrete).
    const WET_DENSITY_LBS_PER_CUFT = sd('densityLbFt3', 145);
    // Cured/dry weight runs a few percent lighter than freshly-poured wet
    // weight due to bleed-water loss during the ~28-day cure — this is an
    // approximation (typically cited in the 2%-4% range), not a precise
    // mix-specific figure.
    const DRY_FACTOR = sd('curedWeightFactor', 0.97);
    const LBS_PER_KG = 0.45359237;

    function calc() {
      const l = numOr(len, 0);
      const w = numOr(wid, 0);
      const t = (numOr(thk, 0)) / 12; // inches -> feet

      const cuft = l * w * t;
      const wetLbs = cuft * WET_DENSITY_LBS_PER_CUFT;
      const dryLbs = wetLbs * DRY_FACTOR;
      const wetTons = wetLbs / 2000; // US (short) tons
      const wetKg = wetLbs * LBS_PER_KG;
      const wetTonnes = wetKg / 1000; // metric tonnes

      if (outWetLbs) outWetLbs.textContent = `${Math.round(wetLbs).toLocaleString('en-US')} lbs`;
      if (outWetTons) outWetTons.textContent = `${wetTons.toFixed(2)} US tons`;
      if (outDryLbs) outDryLbs.textContent = `${Math.round(dryLbs).toLocaleString('en-US')} lbs (~cured)`;
      if (outKg) outKg.textContent = `${Math.round(wetKg).toLocaleString('en-US')} kg`;
      if (outTonnes) outTonnes.textContent = `${wetTonnes.toFixed(2)} metric tonnes`;
    }
    const update = guarded(el, () => [
      [len, RULES.side('Length')], [wid, RULES.side('Width')], [thk, RULES.anyThick]
    ], calc);

    [len, wid, thk].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  // 5. GRAVEL BASE CALCULATOR
  function initGravelCalculator() {
    const el = document.getElementById('subcalc-gravel');
    if (!el) return;

    const sqft = el.querySelector('#gravel-sqft');
    const depth = el.querySelector('#gravel-depth');
    const outYards = el.querySelector('#gravel-out-yards');
    const outTons = el.querySelector('#gravel-out-tons');

    function calc() {
      const area = numOr(sqft, 0);
      const d = numOr(depth, 4) / 12; // in ft

      const cuft = area * d;
      // Extra loose stone for compaction (site.gravel_compaction)
      const cuyds = (cuft / 27) * sd('gravelCompaction', 1.15);
      // 1 cubic yard of crushed gravel ~ 1.4 tons (2,800 lbs)
      const tons = cuyds * sd('gravelTonsPerYard', 1.4);

      if (outYards) outYards.textContent = `${cuyds.toFixed(2)} cubic yards`;
      if (outTons) outTons.textContent = `${tons.toFixed(2)} tons crushed gravel`;
    }
    const update = guarded(el, () => [
      [sqft, RULES.area('Surface area')], [depth, { label: 'Gravel depth', min: 0.5, max: 120, unit: 'inches' }]
    ], calc);

    [sqft, depth].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  // 6. REMOVAL / DEMO CALCULATOR
  function initRemovalCalculator() {
    const el = document.getElementById('subcalc-removal');
    if (!el) return;

    const sqft = el.querySelector('#demo-sqft');
    const thick = el.querySelector('#demo-thick');
    const rebar = el.querySelector('#demo-rebar');
    const outCost = el.querySelector('#demo-out-cost');
    const outWeight = el.querySelector('#demo-out-weight');

    function calc() {
      const area = numOr(sqft, 0);
      const t = numOr(thick, 4);
      const hasRebar = rebar && rebar.checked;

      // Base demo rate: $3.00 - $4.00 per sq ft for 4" unreinforced slab
      let ratePerSqFt = sd('demoRate', 3.25);
      if (t > 4) ratePerSqFt += (t - 4) * sd('demoPerInch', 0.50);
      if (hasRebar) ratePerSqFt += sd('demoRebar', 1.00); // harder to break with jackhammer

      const totalCost = area * ratePerSqFt;
      const weightLbs = area * (t / 12) * sd('densityLbFt3', 145);
      const tons = weightLbs / 2000;

      if (outCost) outCost.textContent = `$${totalCost.toFixed(2)} ($${ratePerSqFt.toFixed(2)}/sq ft)`;
      if (outWeight) outWeight.textContent = `${tons.toFixed(1)} tons demo debris`;
    }
    const update = guarded(el, () => [[sqft, RULES.area('Demolition area')], [thick, RULES.slabThick]], calc);

    [sqft, thick, rebar].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  // 7. LABOR CALCULATOR
  function initLaborCalculator() {
    const el = document.getElementById('subcalc-labor');
    if (!el) return;

    const sqft = el.querySelector('#labor-sqft');
    const complexity = el.querySelector('#labor-complexity'); // standard, stamp, difficult
    const outCost = el.querySelector('#labor-out-cost');
    const outHours = el.querySelector('#labor-out-hours');

    function calc() {
      const area = numOr(sqft, 0);
      const comp = complexity ? complexity.value : 'standard';

      let rate = sd('laborPerSqFt', 5.00); // $/sqft
      let crewHoursFactor = sd('crewHoursPerSqFt', 0.035); // crew hours per sqft

      if (comp === 'stamp') {
        rate = sd('laborStamped', 10.00);
        crewHoursFactor = sd('crewHoursPerSqFtStamped', 0.06);
      } else if (comp === 'difficult') {
        rate = sd('laborDifficult', 7.50);
        crewHoursFactor = sd('crewHoursPerSqFtDifficult', 0.05);
      }

      const totalLabor = area * rate;
      const hours = Math.round(area * crewHoursFactor);

      if (outCost) outCost.textContent = `$${totalLabor.toFixed(2)} ($${rate.toFixed(2)}/sq ft)`;
      if (outHours) outHours.textContent = `~${hours} total crew hours`;
    }
    const update = guarded(el, () => [[sqft, RULES.area('Slab area')]], calc);

    [sqft, complexity].forEach(inp => {
      if (inp) {
        inp.addEventListener('input', update);
        inp.addEventListener('change', update);
      }
    });
    update();
  }

  /* ---------------- Single-purpose tools (Phase 5) ----------------
   * Same maths as Slab_Calculator_Pages in inc/calculator-pages.php, which
   * prints the starting results before this script runs.
   */
  const money0 = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const moneyRange = (a, b) => money0(a) + ' – ' + money0(b);
  function bind(inputs, fn) {
    inputs.forEach(inp => {
      if (inp) {
        inp.addEventListener('input', fn);
        inp.addEventListener('change', fn);
      }
    });
    fn();
  }
  function setText(el, text) { if (el) el.textContent = text; }

  function initYardCalculator() {
    const el = document.getElementById('subcalc-yards');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const inputs = [q('yd-length'), q('yd-width'), q('yd-thick'), q('yd-waste')];
    bind(inputs, guarded(el, () => [[inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')], [inputs[2], RULES.anyThick]], () => {
      const net = numOr(inputs[0], 0) * numOr(inputs[1], 0) * numOr(inputs[2], 0) / 12 / 27;
      const withWaste = net * (1 + numOr(inputs[3], 0) / 100);
      const order = Rules.orderVolume(withWaste);
      setText(q('yd-out-order'), order.toFixed(2) + ' yd³');
      setText(q('yd-out-waste'), withWaste.toFixed(2) + ' yd³');
      setText(q('yd-out-net'), 'Net: ' + net.toFixed(2) + ' yd³');
      setText(q('yd-out-trucks'), String(Rules.truckLoads(order)));
      const min = sd('commonMinYd', [5, 6]);
      setText(q('yd-out-note'), order > 0 && order < min[0] ? 'Under ' + min[0] + ' yd³: many plants add a short-load fee. Compare with bags.' : '');
    }));
  }

  function initReadyMixCalculator() {
    const el = document.getElementById('subcalc-readymix');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const inputs = [q('rm-length'), q('rm-width'), q('rm-thick'), q('rm-psi'), q('rm-waste'), q('rm-per-load')];
    bind(inputs, guarded(el, () => [
      [inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')], [inputs[2], RULES.slabThick], [inputs[4], RULES.waste]
    ], () => {
      const net = numOr(inputs[0], 0) * numOr(inputs[1], 0) * numOr(inputs[2], 0) / 12 / 27;
      const required = net * (1 + numOr(inputs[4], 0) / 100);
      const order = Rules.orderVolume(required);
      const prices = sd('psiPrices', {});
      const price = prices[inputs[3].value] || [135, 160];
      const trucks = Rules.truckLoads(order);
      const perLoad = !!(inputs[5] && inputs[5].checked);
      const fee = sd('deliveryFee', 120) * (perLoad ? trucks : 1);
      const min = sd('commonMinYd', [5, 6]);
      const shortFee = (order > 0 && order < min[0]) ? sd('shortLoadFlat', [80, 200]) : [0, 0];
      const lo = order > 0 ? order * price[0] + fee + shortFee[0] : 0;
      const hi = order > 0 ? order * price[1] + fee + shortFee[1] : 0;
      setText(q('rm-out-total'), moneyRange(lo, hi));
      setText(q('rm-out-total-note'), 'Concrete + ' + money0(fee) + ' delivery' + (trucks > 1 ? (perLoad ? ' (' + trucks + ' loads)' : ' (counted once)') : '') + (shortFee[1] ? ' + short-load fee' : ''));
      setText(q('rm-out-yards'), order.toFixed(2) + ' yd³');
      setText(q('rm-out-trucks'), 'From ' + required.toFixed(2) + ' yd³ with waste, ' + trucks + (trucks === 1 ? ' truck' : ' trucks'));
      setText(q('rm-out-price'), moneyRange(price[0], price[1]));
      setText(q('rm-out-note'), shortFee[1] ? 'Below the usual ' + min[0] + '–' + min[1] + ' yd³ minimum: a short-load fee of ' + moneyRange(shortFee[0], shortFee[1]) + ' is included.' : '');
    }));
  }

  function initMixCalculator() {
    const el = document.getElementById('subcalc-mix');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const inputs = [q('mix-length'), q('mix-width'), q('mix-thick'), q('mix-ratio'), q('mix-waste')];
    bind(inputs, guarded(el, () => [
      [inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')], [inputs[2], RULES.anyThick], [inputs[4], RULES.waste]
    ], () => {
      const parts = inputs[3].value.split(':').map(parseFloat);
      const sum = parts.reduce((a, b) => a + b, 0) || 1;
      const wet = numOr(inputs[0], 0) * numOr(inputs[1], 0) * numOr(inputs[2], 0) / 12 * (1 + numOr(inputs[4], 0) / 100);
      const dry = wet * sd('dryVolumeFactor', 1.54);
      const cementFt3 = dry * parts[0] / sum;
      const sandYd = dry * parts[1] / sum / 27;
      const stoneYd = dry * parts[2] / sum / 27;
      const bagFt3 = sd('cementBagFt3', 1);
      const cementLb = cementFt3 / bagFt3 * sd('cementBagLb', 94);
      setText(q('mix-out-cement'), ceilCount(cementFt3 / bagFt3) + ' bags');
      setText(q('mix-out-sand'), (sandYd * sd('sandTonsPerYd', 1.35)).toFixed(2) + ' tons');
      setText(q('mix-out-sand-yd'), sandYd.toFixed(2) + ' yd³');
      setText(q('mix-out-stone'), (stoneYd * sd('gravelTonsPerYard', 1.4)).toFixed(2) + ' tons');
      setText(q('mix-out-stone-yd'), stoneYd.toFixed(2) + ' yd³');
      setText(q('mix-out-water'), Math.round(cementLb * sd('waterCementRatio', 0.5) / 8.34) + ' gallons');
    }));
  }

  function initWasteCalculator() {
    const el = document.getElementById('subcalc-waste');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const inputs = [q('wst-length'), q('wst-width'), q('wst-thick'), q('wst-level'), q('wst-price')];
    bind(inputs, guarded(el, () => [
      [inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')], [inputs[2], RULES.anyThick], [inputs[4], RULES.price('Ready-mix price')]
    ], () => {
      const netFt3 = numOr(inputs[0], 0) * numOr(inputs[1], 0) * numOr(inputs[2], 0) / 12;
      const orderFt3 = netFt3 * (1 + numOr(inputs[3], 0) / 100);
      const extraYd = (orderFt3 - netFt3) / 27;
      const yields = sd('bagYields', { '80': 0.60 });
      setText(q('wst-out-order'), (orderFt3 / 27).toFixed(2) + ' yd³');
      setText(q('wst-out-net'), 'Net: ' + (netFt3 / 27).toFixed(2) + ' yd³. Order ' + Rules.orderVolume(orderFt3 / 27).toFixed(2) + ' yd³ of ready-mix');
      setText(q('wst-out-extra'), extraYd.toFixed(2) + ' yd³');
      setText(q('wst-out-extra-cost'), 'Costs about ' + money0(extraYd * numOr(inputs[4], sd('readyMixPerYard', 150))));
      setText(q('wst-out-bags'), ceilCount(orderFt3 / yields['80']) + ' bags');
    }, ['wst-out-short']));
  }

  function initMeshCalculator() {
    const el = document.getElementById('subcalc-mesh');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const inputs = [q('mesh-length'), q('mesh-width'), q('mesh-type')];
    bind(inputs, guarded(el, () => [[inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')]], () => {
      const l = numOr(inputs[0], 0);
      const w = numOr(inputs[1], 0);
      const lap = sd('meshOverlapIn', 6) / 12;
      const chairFt = sd('chairGridFt', [3, 4])[1];
      const up = (x) => Math.ceil(x - 1e-9);
      let count, price, unit;
      if (inputs[2].value === 'roll') {
        const roll = sd('meshRollFt', [5, 150]);
        const lane = roll[0] - lap;
        const run = Math.min(up(w / lane) * l, up(l / lane) * w);
        count = up(run / roll[1]);
        price = sd('meshRollPrice', [180, 300]);
        unit = count === 1 ? 'roll' : 'rolls';
      } else {
        const sh = sd('meshSheetFt', [5, 10]);
        const a = sh[0] - lap;
        const b = sh[1] - lap;
        count = Math.min(up(l / b) * up(w / a), up(l / a) * up(w / b));
        price = sd('meshSheetPrice', [12, 20]);
        unit = count === 1 ? 'sheet' : 'sheets';
      }
      const chairs = (l > 0 && w > 0) ? (Math.floor(l / chairFt) + 1) * (Math.floor(w / chairFt) + 1) : 0;
      setText(q('mesh-out-count'), count + ' ' + unit);
      setText(q('mesh-out-chairs'), chairs + ' chairs');
      setText(q('mesh-out-cost'), moneyRange(count * price[0], count * price[1]));
    }));
  }

  function initFormCalculator() {
    const el = document.getElementById('subcalc-forms');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const inputs = [q('form-length'), q('form-width'), q('form-thick'), q('form-board-len'), q('form-stake')];
    bind(inputs, guarded(el, () => [[inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')], [inputs[2], RULES.slabThick]], () => {
      const l = numOr(inputs[0], 0);
      const w = numOr(inputs[1], 0);
      const t = numOr(inputs[2], 0);
      const boardLen = parseFloat(inputs[3].value) || 12;
      const stakeFt = parseFloat(inputs[4].value) || 3;
      const depths = sd('formBoardDepthIn', { '2x4': 3.5, '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 });
      let board = '2x12';
      for (const name of Object.keys(depths)) {
        if (depths[name] >= t - 0.5) { board = name; break; }
      }
      let boards = 0, stakes = 0;
      [l, l, w, w].forEach(side => {
        if (side <= 0) return;
        const n = Math.ceil(side / boardLen - 1e-9);
        boards += n;
        stakes += Math.ceil(side / stakeFt - 1e-9) + (n - 1);
      });
      const perim = 2 * (l + w);
      setText(q('form-out-boards'), boards + ' × ' + board);
      setText(q('form-out-perimeter'), Math.round(perim) + ' linear ft of form');
      setText(q('form-out-stakes'), stakes + ' stakes');
      setText(q('form-out-screws'), (stakes * 2) + ' screws');
      setText(q('form-out-cost'), money0(perim * sd('forms', 2.20)));
    }));
  }

  /* ---------------- Phase 6 tools ----------------
   * Same maths as Slab_Data::post_hole(), steps_volume() and
   * bags_vs_truck() in inc/site-data.php, which print the starting results.
   */
  const wastePct = () => sd('wastePct', 10);

  // Bags vs. truck bill for a net volume (yd³) with the given prices.
  function concreteBill(netYd, o) {
    const orderFt3 = netYd * 27 * (1 + wastePct() / 100);
    const bags = netYd > 0 ? ceilCount(orderFt3 / o.bagYield) : 0;
    const bagCost = bags * o.bagPrice + (bags > 0 ? o.mixer : 0);
    const order = Rules.orderVolume(orderFt3 / 27);
    const short = order > 0 && order < o.minYd;
    const truckCost = order > 0 ? order * o.rmPrice + o.fee + (short ? o.shortFee : 0) : 0;
    const perHour = (sd('bagsPerHourMixer', [20, 30])[0] + sd('bagsPerHourMixer', [20, 30])[1]) / 2;
    return {
      bags: bags, bagCost: bagCost, mixHours: bags / perHour,
      order: order, short: short, truckCost: truckCost,
      trucks: Rules.truckLoads(order),
      cheaper: bagCost <= truckCost ? 'bags' : 'truck'
    };
  }
  function defaultBillOpts() {
    const mid = (pair) => (pair[0] + pair[1]) / 2;
    return {
      bagYield: sd('bagYields', { '80': 0.6 })['80'],
      bagPrice: sd('bagPrice', 6.5),
      mixer: mid(sd('mixerRentalDay', [50, 100])),
      rmPrice: sd('readyMixPerYard', 150),
      fee: sd('deliveryFee', 120),
      shortFee: mid(sd('shortLoadFlat', [80, 200])),
      minYd: sd('commonMinYd', [5, 6])[0]
    };
  }
  const fmtNum = (n, d) => parseFloat(n.toFixed(d)).toLocaleString('en-US');

  function initFencePostCalculator() {
    const el = document.getElementById('subcalc-fenceposts');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const P = sd('posts', null);
    if (!P) return;
    const yields = sd('bagYields', { '80': 0.6, '60': 0.45 });
    const prices = sd('bagPrices', { '80': 6.5, '60': 5.25 });
    const postW = (key) => { const s = P.sizes[key][2]; return Array.isArray(s) ? Math.max(s[0], s[1]) : s; };
    const postArea = (key) => {
      const s = P.sizes[key];
      if (s[1] === 'round') return Math.PI * Math.pow(s[2] / 2, 2);
      if (s[1] === 'rect') return s[2][0] * s[2][1];
      return s[2] * s[2];
    };
    const heightRule = { label: 'Fence height', min: 1, max: 30, unit: 'ft' };
    // Suggested hole for the post and fence height (Slab_Data::post_hole_diameter()).
    function suggest() {
      if (Check.problem(Check.read(q('fp-height')), heightRule)) return;
      const key = q('fp-post').value;
      const chain = P.chain_link_hole_in || {};
      q('fp-dia').value = chain[key] || Math.max(6, Math.round(postW(key) * P.hole_factor / 2) * 2);
      const h = numOr(q('fp-height'), 6);
      q('fp-depth').value = Math.round(h * 12 * P.depth_fraction[0] / 6) * 6 + P.gravel_in;
    }
    q('fp-post').addEventListener('change', () => { suggest(); update(); });
    q('fp-height').addEventListener('input', () => { suggest(); update(); });
    function calc() {
      const key = q('fp-post').value;
      const count = numOr(q('fp-count'), 0);
      const dia = numOr(q('fp-dia'), 0);
      const depth = numOr(q('fp-depth'), 0);
      const mix = q('fp-mix').value;
      const fill = Math.max(0, depth - P.gravel_in);
      const perHole = Math.max(0, Math.PI * Math.pow(dia / 2, 2) - postArea(key)) * fill / 1728 * (1 + wastePct() / 100);
      const yieldFt3 = mix === 'fast' ? P.fast_set_yield : yields[mix];
      const price = mix === 'fast' ? P.fast_set_price : prices[mix];
      const total = perHole * count;
      const bags = total > 0 ? ceilCount(total / yieldFt3) : 0;
      const label = mix === 'fast' ? P.fast_set_lb + '-lb fast-set' : mix + '-lb';
      setText(q('fp-out-total'), bags + ' bags');
      setText(q('fp-out-cost'), money0(bags * price) + ' in ' + label + ' mix');
      setText(q('fp-out-per'), fmtNum(perHole / yieldFt3, 1));
      setText(q('fp-out-per-note'), perHole.toFixed(2) + ' ft³ per hole (+' + wastePct() + '%)');
      setText(q('fp-out-gravel'), fmtNum(Math.PI * Math.pow(dia / 2, 2) * P.gravel_in / 1728 * count, 1) + ' ft³');
      const s = P.sizes[key];
      const w = postW(key);
      setText(q('fp-out-note'), dia > 0 && dia < w + 4 ? 'The hole is barely wider than the post: aim for about ' + P.hole_factor + ' × the post width so there is concrete all around it.' : (s && fill <= 0 ? 'The hole is no deeper than the gravel layer.' : ''));
    }
    const update = guarded(el, () => [
      [q('fp-count'), RULES.count('Number of posts', 10000)],
      [q('fp-height'), heightRule],
      [q('fp-dia'), { label: 'Hole diameter', min: 2, max: 60, unit: 'inches' }],
      [q('fp-depth'), { label: 'Hole depth', min: 6, max: 240, unit: 'inches' }]
    ], calc);
    bind([q('fp-count'), q('fp-dia'), q('fp-depth'), q('fp-mix')], update);
  }

  function initStepsCalculator() {
    const el = document.getElementById('subcalc-steps');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const ST = sd('steps', null);
    if (!ST) return;
    const inputs = [q('st-count'), q('st-width'), q('st-landing'), q('st-rise'), q('st-tread')];
    const yields = sd('bagYields', { '80': 0.6, '60': 0.45 });
    bind(inputs, guarded(el, () => [
      [inputs[0], RULES.count('Number of steps', 20)],
      [inputs[1], { label: 'Width', min: 1, max: 100, unit: 'ft' }],
      [inputs[2], { label: 'Landing depth', max: 100, unit: 'ft' }],
      [inputs[3], { label: 'Rise', min: 1, max: 24, unit: 'inches' }],
      [inputs[4], { label: 'Tread', min: 1, max: 60, unit: 'inches' }]
    ], () => {
      const n = numOr(inputs[0], 0);
      const w = numOr(inputs[1], 0);
      const landing = numOr(inputs[2], 0);
      const rise = numOr(inputs[3], 0);
      const tread = numOr(inputs[4], 0);
      const stepsFt3 = w * (tread / 12) * (rise / 12) * n * (n + 1) / 2;
      const net = stepsFt3 + w * landing * (n * rise / 12);
      const orderFt3 = net * (1 + wastePct() / 100);
      const sideSqft = (tread / 12) * (rise / 12) * n * (n + 1) / 2 + landing * (n * rise / 12);
      const bill = concreteBill(net / 27, defaultBillOpts());
      const per = ST.installed_per_step;
      const k = Math.max(1, w / 4);
      setText(q('st-out-yards'), (orderFt3 / 27).toFixed(2) + ' yd³');
      setText(q('st-out-bags'), (net > 0 ? ceilCount(orderFt3 / yields['80']) : 0) + ' × 80-lb or ' + (net > 0 ? ceilCount(orderFt3 / yields['60']) : 0) + ' × 60-lb bags');
      setText(q('st-out-diy'), money0(bill.cheaper === 'bags' ? bill.bagCost : bill.truckCost));
      setText(q('st-out-diy-note'), 'Cheapest: ' + (bill.cheaper === 'bags' ? 'bags' : 'ready-mix'));
      setText(q('st-out-pro'), moneyRange(Math.round(per[0] * n * k / 10) * 10, Math.round(per[1] * n * k / 10) * 10));
      setText(q('st-out-size'), fmtNum(n * rise, 2) + ' in × ' + fmtNum(n * tread + landing * 12, 1) + ' in');
      setText(q('st-out-forms'), fmtNum(n * w, 1) + ' lin ft riser boards');
      setText(q('st-out-ply'), (function (n) { return n + (n === 1 ? ' sheet' : ' sheets'); })(ceilCount(2 * sideSqft / 32)) + ' of 4 × 8 plywood for the sides');
      const issues = [];
      if (rise > ST.riser_max_in) issues.push('rise is over ' + ST.riser_max_in + ' in');
      if (tread > 0 && tread < ST.tread_min_in) issues.push('tread is under ' + ST.tread_min_in + ' in');
      if (w > 0 && w * 12 < ST.width_min_in) issues.push('width is under ' + ST.width_min_in + ' in');
      if (landing > 0 && landing * 12 < ST.landing_min_in) issues.push('landing is under ' + ST.landing_min_in + ' in deep');
      const note = q('st-out-code');
      if (note) {
        note.textContent = issues.length
          ? 'Check the code: ' + issues.join(', ') + ' (IRC R311.7).'
          : 'Meets IRC limits: rise ≤ ' + ST.riser_max_in + ' in, tread ≥ ' + ST.tread_min_in + ' in, width ≥ ' + ST.width_min_in + ' in.' + (n >= 4 ? ' Four or more risers need a handrail.' : '');
        note.classList.toggle('calc-field-warn', issues.length > 0);
      }
    }));
  }

  function initBreakEvenCalculator() {
    const el = document.getElementById('subcalc-breakeven');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const yields = sd('bagYields', { '80': 0.6 });
    const prices = sd('bagPrices', { '80': 6.5 });
    // Picking a bag size fills in its typical price.
    q('be-bag').addEventListener('change', () => {
      const p = prices[q('be-bag').value];
      if (p) q('be-bag-price').value = Number(p).toFixed(2);
    });
    const inputs = ['be-length', 'be-width', 'be-thick', 'be-bag', 'be-bag-price', 'be-mixer', 'be-rm-price', 'be-fee', 'be-short', 'be-min'].map(q);
    bind(inputs, guarded(el, () => [
      [inputs[0], RULES.side('Length')], [inputs[1], RULES.side('Width')], [inputs[2], RULES.slabThick],
      [inputs[4], RULES.price('Price per bag')], [inputs[5], RULES.price('Mixer rental')],
      [inputs[6], RULES.price('Ready-mix price')], [inputs[7], RULES.price('Delivery fee')],
      [inputs[8], RULES.price('Short-load fee')], [inputs[9], { label: 'Plant minimum', max: 100, unit: 'yd³' }]
    ], () => {
      const net = numOr(inputs[0], 0) * numOr(inputs[1], 0) * numOr(inputs[2], 0) / 12 / 27;
      const o = {
        bagYield: yields[inputs[3].value] || 0.6,
        bagPrice: numOr(inputs[4], 0),
        mixer: numOr(inputs[5], 0),
        rmPrice: numOr(inputs[6], 0),
        fee: numOr(inputs[7], 0),
        shortFee: numOr(inputs[8], 0),
        minYd: numOr(inputs[9], 0)
      };
      const r = concreteBill(net, o);
      let even = null;
      for (let i = 1; i <= 200; i++) {
        const b = concreteBill(i * 0.05, o);
        if (b.truckCost <= b.bagCost) { even = i * 0.05; break; }
      }
      setText(q('be-out-verdict'), net > 0 ? (r.cheaper === 'bags' ? 'Bags' : 'Ready-mix') : '–');
      setText(q('be-out-saving'), net > 0 ? 'Saves ' + money0(Math.abs(r.truckCost - r.bagCost)) : '');
      setText(q('be-out-bags'), money0(r.bagCost));
      setText(q('be-out-bags-note'), r.bags + ' bags, about ' + fmtNum(r.mixHours, 1) + ' h of mixing');
      setText(q('be-out-truck'), money0(r.truckCost));
      setText(q('be-out-truck-note'), fmtNum(r.order, 2) + ' yd³' + (r.short ? ' incl. short-load fee' : '') + (r.trucks > 1 ? ', ' + r.trucks + ' trucks' : ''));
      const evenEl = q('be-out-even');
      if (evenEl) {
        evenEl.innerHTML = even !== null
          ? 'Break-even: ready-mix is cheaper above about <strong>' + fmtNum(even, 2) + ' yd³</strong> with these prices (a 4-in slab of about ' + Math.round(even * 27 * 3 / 5) * 5 + ' sq ft).'
          : 'With these prices bags stay cheaper up to 10 yd³.';
      }
      drawChart(q('be-chart'), net, even, o);
    }));
  }

  // Bag and truck cost against volume, with the user's pour marked.
  function drawChart(box, net, even, o) {
    if (!box) return;
    const maxYd = Math.max(3, Math.ceil(Math.max(net, even || 0) * 1.4));
    const W = 640, H = 260, L = 56, R = 16, T = 16, B = 40;
    const pts = [];
    let maxCost = 0;
    for (let i = 0; i <= 120; i++) {
      const v = maxYd * i / 120;
      const b = concreteBill(v, o);
      pts.push([v, b.bagCost, b.truckCost]);
      maxCost = Math.max(maxCost, b.bagCost, b.truckCost);
    }
    maxCost = Math.max(100, Math.ceil(maxCost / 250) * 250);
    const x = (v) => L + (W - L - R) * v / maxYd;
    const y = (c) => T + (H - T - B) * (1 - c / maxCost);
    const line = (k) => pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[k]).toFixed(1)).join(' ');
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const c = maxCost * i / 4;
      grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(c) + '" y2="' + y(c) + '" stroke="#e2e8f0"/>'
        + '<text x="' + (L - 6) + '" y="' + (y(c) + 4) + '" text-anchor="end" font-size="11" fill="#64748b">' + money0(c) + '</text>';
    }
    // About ten labels at most, whatever the pour size.
    const labelStep = maxYd > 20 ? Math.ceil(maxYd / 10) : (maxYd > 6 ? 2 : 1);
    for (let v = 0; v <= maxYd; v += labelStep) {
      grid += '<text x="' + x(v) + '" y="' + (H - B + 16) + '" text-anchor="middle" font-size="11" fill="#64748b">' + v + '</text>';
    }
    grid += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="11" fill="#64748b">cubic yards (net)</text>';
    let marks = '';
    if (even !== null && even <= maxYd) {
      marks += '<line x1="' + x(even) + '" x2="' + x(even) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#16a34a" stroke-dasharray="4 4"/>'
        + '<text x="' + (x(even) + 4) + '" y="' + (T + 12) + '" font-size="11" fill="#15803d">break-even ' + fmtNum(even, 2) + ' yd³</text>';
    }
    if (net > 0 && net <= maxYd) {
      marks += '<line x1="' + x(net) + '" x2="' + x(net) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#0f172a" stroke-width="1.5"/>'
        + '<text x="' + (x(net) + 4) + '" y="' + (T + 26) + '" font-size="11" fill="#0f172a">your pour</text>';
    }
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bag and ready-mix cost by volume" style="width:100%;height:auto;display:block">'
      + grid
      + '<path d="' + line(1) + '" fill="none" stroke="#d97706" stroke-width="2.5"/>'
      + '<path d="' + line(2) + '" fill="none" stroke="#2563eb" stroke-width="2.5"/>'
      + marks
      + '</svg><div class="be-legend"><span class="be-key be-key-bags"></span>Bags' + (o.mixer > 0 ? ' + mixer' : '') + ' <span class="be-key be-key-truck"></span>Ready-mix truck</div>';
  }

  /* Compare 2-3 quotes (Bid Checker v2, /concrete-quote-checker/).
   * Each quote is priced by the calculator itself for its own scope, with
   * the prices and location set there, and graded by the Bid Check tab's own
   * benchmark (cost-rules.js), so both tools give one quote one verdict.
   * Missing items are then priced in at the middle of the range (direct cost
   * + half the markup) so the quotes compare like for like. */
  function initQuoteCompare() {
    const el = document.getElementById('subcalc-quotecompare');
    if (!el) return;
    const q = (id) => el.querySelector('#' + id);
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const OP = sd('overheadProfit', 0.25);
    const FINISH_NAMES = { broom: 'broom', trowel: 'smooth trowel', exposed: 'exposed aggregate', stamped: 'stamped' };
    const LABELS = { base: 'excavation & gravel', vapor: 'vapor barrier', demo: 'old slab removal', pump: 'pump', permit: 'permit', rebar: 'rebar', mesh: 'wire mesh' };
    const cards = Array.from(el.querySelectorAll('.qc-quote'));

    function readQuote(card, i) {
      const inc = {};
      card.querySelectorAll('.qc-inc').forEach(cb => { inc[cb.value] = cb.checked; });
      const reinf = card.querySelector('.qc-reinf').value;
      inc.rebar = reinf === 'rebar';
      inc.mesh = reinf === 'mesh';
      const name = card.querySelector('.qc-name').value.trim() || ('Contractor ' + String.fromCharCode(65 + i));
      return { name: name, total: parseFloat(card.querySelector('.qc-total').value), finish: card.querySelector('.qc-finish').value, inc: inc };
    }

    // The calculator's result for one slab with exactly this scope.
    function priceScope(size, finish, inc) {
      return window.SlabCalculatorEngine.estimateFor({
        lengthFt: size[0], widthFt: size[1], thicknessIn: size[2], quantity: 1,
        enableSitePrep: !!inc.base,
        enableVaporBarrier: !!inc.vapor,
        enableDemoRemoval: !!inc.demo,
        enablePumpRental: !!inc.pump,
        reinforcementType: inc.rebar ? 'rebar' : (inc.mesh ? 'mesh' : 'none'),
        finishType: finish
      });
    }
    function benchmark(size, finish, inc) {
      const permit = sd('permitFlatwork', [50, 350]);
      return Rules.bidBenchmark(priceScope(size, finish, inc), inc.permit ? (permit[0] + permit[1]) / 2 : 0);
    }

    function calc() {
      const l = numOr(q('qc-length'), 0);
      const w = numOr(q('qc-width'), 0);
      const t = numOr(q('qc-thick'), 0);
      const region = window.SlabCalculatorRegion;
      setText(q('qc-region'), 'Uses the prices in the calculator above: '
        + (region && region.index !== 1 ? region.name + ' rates (index ' + region.index.toFixed(2) + ')' : 'U.S. national average rates')
        + ', plus any price you change there. Pick your state there first.');
      const quotes = cards.map(readQuote).filter(x => x.total > 0);
      const box = q('qc-result');
      if (!box) return;
      const problems = Check.checkFields([
        [q('qc-length'), RULES.side('Length')], [q('qc-width'), RULES.side('Width')], [q('qc-thick'), RULES.slabThick]
      ].concat(cards.map((card, i) => [card.querySelector('.qc-total'), { label: 'Quote ' + (i + 1), money: true, blank: 0 }])));
      if (problems.length) {
        box.innerHTML = '<p class="calc-field-note">' + esc(problems[0]) + '</p>';
        return;
      }
      if (quotes.length < 2) {
        box.innerHTML = '<p class="calc-field-note">Enter at least two quote totals and tick what each one includes.</p>';
        return;
      }
      const size = [l, w, t];
      const bad = priceScope(size, quotes[0].finish, quotes[0].inc).issues.find(it => !it.warning);
      if (bad) {
        box.innerHTML = '<p class="calc-field-note">Fix this field in the calculator above first. ' + esc(bad.message) + '</p>';
        return;
      }
      // The most complete scope across the quotes: every item any of them includes.
      const union = {};
      quotes.forEach(x => Object.keys(x.inc).forEach(k => { if (x.inc[k]) union[k] = true; }));
      if (union.rebar) delete union.mesh; // rebar covers the mesh line
      const rows = quotes.map(x => {
        const b = benchmark(size, x.finish, x.inc);
        const missing = Object.keys(union).filter(k => !x.inc[k]);
        const add = (benchmark(size, x.finish, union).direct - b.direct) * (1 + OP / 2);
        return { q: x, b: b, tier: Rules.gradeBid(x.total, b), missing: missing, adjusted: x.total + add };
      });
      // A stamped and a broom slab are different products: no best value then.
      const finishes = rows.map(r => r.q.finish).filter((f, i, all) => all.indexOf(f) === i);
      const usable = rows.filter(r => r.tier.key !== 'low');
      const best = finishes.length > 1 ? null : (usable.length ? usable : rows).reduce((a, r) => (r.adjusted < a.adjusted ? r : a));
      let html = '<div class="table-responsive"><table class="data-table"><thead><tr><th>Quote</th><th>Price</th><th>Our estimate for its scope</th><th>Verdict</th><th>Not included</th><th>Like-for-like price</th></tr></thead><tbody>';
      rows.forEach(r => {
        html += '<tr><td><strong>' + esc(r.q.name) + '</strong></td>'
          + '<td>' + money0(r.q.total) + '<br><span class="table-sub">$' + (r.q.total / (l * w)).toFixed(2) + '/sq ft</span></td>'
          + '<td>' + moneyRange(r.b.direct, r.b.high) + '</td>'
          + '<td><span class="bid-grade ' + r.tier.cls + '" style="display:inline-flex"><span class="bid-grade-dot"></span>' + esc(r.tier.label) + '</span></td>'
          + '<td>' + (r.missing.length ? esc(r.missing.map(k => LABELS[k]).join(', ')) : 'Nothing') + '</td>'
          + '<td' + (r === best ? ' class="qc-best"' : '') + '>' + money0(r.adjusted) + (r === best ? ' ✓' : '') + '</td></tr>';
      });
      html += '</tbody></table></div>';
      const lowQuote = rows.find(r => r.tier.key === 'low');
      html += '<p class="calc-field-note">"Like-for-like" adds what each quote leaves out of the most complete one, at our estimate plus half the usual markup. '
        + (best
          ? '<strong>' + esc(best.q.name) + '</strong> is the lowest on that basis' + (best.missing.length ? ' once its missing items are added' : '') + '.'
          : '<strong>These quotes have different finishes</strong> (' + esc(finishes.map(f => FINISH_NAMES[f]).join(', ')) + '), so they are not for the same work. Ask for prices with the same finish to compare them.')
        + (lowQuote ? ' ' + esc(lowQuote.q.name) + ' is below the non-labor costs of its scope: ask what is left out before you sign.' : '')
        + ' Our estimates are modelled, not a survey of local bids, and leave out contingency.</p>';
      box.innerHTML = html;
    }

    const inputs = Array.from(el.querySelectorAll('input, select'));
    bind(inputs, calc);
    // The region picker in the calculator above changes labor and concrete prices.
    document.addEventListener('slabcalc:updated', calc);
  }

  function initSupportingInputs() {
    // Generic event binding for instant feedback across supporting tools
  }

})();
