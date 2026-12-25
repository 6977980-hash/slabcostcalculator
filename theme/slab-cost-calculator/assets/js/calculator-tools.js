/**
 * CALCULATOR PLANNING TOOLS
 * Regional price index, slab & rebar blueprint, contractor bid checker and
 * pour-day weather check. Reads every figure from the result object that
 * primary-calculator.js publishes (the `slabcalc:updated` event), so these
 * tools never disagree with the dashboard, the BOQ table or the PDF.
 */

(function () {
  'use strict';

  const FEET_TO_METERS = 0.3048;

  // Site-wide figures from inc/site-data.php (window.SLAB_DATA).
  const SD = window.SLAB_DATA || {};
  const sd = (key, fallback) => (SD[key] !== undefined && SD[key] !== null ? SD[key] : fallback);

  // National baseline rates. Same defaults as the calculator form.
  const BASE_RATES = {
    readyMixPerYard: sd('readyMixPerYard', 150.00),
    excavationPerSqFt: sd('excavation', 1.50),
    laborPerSqFt: sd('laborPerSqFt', 5.00),
    laborPerHour: sd('crewHour', 140.00) // whole crew, not one finisher
  };
  const SPLICE_ALLOWANCE = sd('spliceAllowance', 0.10);
  const EDGE_COVER_FT = sd('edgeCoverIn', 3) / 12;
  const WX = {
    cold: sd('coldF', 40),
    cool: sd('coolF', 50),
    hot: sd('hotF', 85),
    concreteLimit: sd('concreteTempLimitF', [90, 95]),
    evap: sd('evapLimitLb', 0.2)
  };
  // Forecast values the pour-day check accepts, in °F, % and mph.
  const WX_LIMITS = { tempF: [-40, 130], humidity: [0, 100], windMph: [0, 100] };
  const Check = window.SlabInput;
  const Rules = window.SlabRules; // assets/js/cost-rules.js
  const fToC = (f) => Math.round((f - 32) * 5 / 9);

  // Location factors (U.S. national average = 1.00) from inc/site-data.php
  // ('locations'), the same figures the state pages and price report use.
  // Local quotes still vary; these set a sensible starting rate, not a
  // guaranteed price.
  const METROS = sd('metros', []);
  const STATES = sd('states', []);

  const REGIONS = { us: { name: 'U.S. National Average', index: 1.00 } };
  METROS.forEach(m => { REGIONS['m-' + m[0]] = { name: m[1], index: m[2] }; });
  STATES.forEach(st => { REGIONS['s-' + st[0]] = { name: st[1], index: st[2] }; });

  let root = null;
  let lastResult = null;
  let region = REGIONS.us;

  function $(sel) { return root.querySelector(sel); }

  function money(n, dec) {
    const d = dec === undefined ? 0 : dec;
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function esc(str) {
    return String(str).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  /* ======================= 1. REGIONAL PRICE INDEX ======================= */

  function buildRegionSelect() {
    const sel = $('#calc-region');
    if (!sel) return;
    const metroGroup = document.createElement('optgroup');
    metroGroup.label = 'Major metro areas';
    METROS.forEach(m => metroGroup.appendChild(new Option(`${m[1]} (${m[2].toFixed(2)})`, 'm-' + m[0])));
    const stateGroup = document.createElement('optgroup');
    stateGroup.label = 'States';
    STATES.forEach(st => stateGroup.appendChild(new Option(`${st[1]} (${st[2].toFixed(2)})`, 's-' + st[0])));
    sel.appendChild(metroGroup);
    sel.appendChild(stateGroup);
    sel.addEventListener('change', () => applyRegion(sel.value));
  }

  function setInput(id, value) {
    const el = $(id);
    if (el) el.value = value;
    return el;
  }

  // The rates a location scales. `loaded` remembers the value the location (or
  // the page's defaults) last put in each field: any other value was typed by
  // the visitor and is kept when they pick another location. A blank field, or
  // Reset, loads the location's rate again. The ready-mix price goes through
  // the engine, which stores it per yard in both unit systems.
  const REGION_RATES = [
    { label: 'ready-mix', base: BASE_RATES.readyMixPerYard,
      get: () => window.SlabCalculatorEngine.getReadyMixPerYard(),
      set: (v) => window.SlabCalculatorEngine.setReadyMixPerYard(v) },
    { label: 'excavation', base: BASE_RATES.excavationPerSqFt, field: '#calc-excavation-rate' },
    { label: 'hourly crew rate', base: BASE_RATES.laborPerHour, field: '#calc-labor-hourly-rate' },
    { label: 'labor per sq ft', base: BASE_RATES.laborPerSqFt, field: '#calc-labor-sqft-rate' }
  ].map(rate => {
    if (rate.field) {
      rate.get = () => Check.read($(rate.field));
      rate.set = (v) => setInput(rate.field, v.toFixed(2));
    }
    rate.loaded = parseFloat(rate.base.toFixed(2));
    return rate;
  });

  function applyRegion(key, replaceTyped) {
    region = REGIONS[key] || REGIONS.us;
    const kept = [];
    REGION_RATES.forEach(rate => {
      const now = rate.get();
      if (!replaceTyped && now !== null && Math.abs(now - rate.loaded) > 1e-6) {
        kept.push(rate.label);
        return;
      }
      rate.loaded = parseFloat((rate.base * region.index).toFixed(2));
      rate.set(rate.loaded);
    });
    window.SlabCalculatorRegion = { key: key, name: region.name, index: region.index, kept: kept };
    // One input event makes the engine re-read every field and recalculate.
    const trigger = $('#calc-labor-sqft-rate');
    if (trigger) trigger.dispatchEvent(new Event('input', { bubbles: true }));
    updateRegionTag(kept);
  }

  function updateRegionTag(kept) {
    const note = $('#calc-region-kept');
    if (note) {
      note.hidden = !kept.length;
      note.textContent = kept.length
        ? `Kept the prices you typed: ${kept.join(', ')}. To use the ${region.name} rates instead, clear those fields and pick the location again, or press Reset.`
        : '';
    }
    const tag = $('#out-region-tag');
    if (!tag) return;
    const own = kept.length ? ', except the prices you typed' : '';
    if (region.index === 1) {
      tag.textContent = `Based on U.S. national average rates${own}`;
      tag.classList.remove('is-adjusted');
    } else {
      tag.textContent = `Adjusted to ${region.name} regional cost index (x${region.index.toFixed(2)})${own}`;
      tag.classList.add('is-adjusted');
    }
  }

  /* ========================= 2. SLAB BLUEPRINT ========================== */

  // Control joints: 2.5 x thickness (in) in feet, capped at 15 ft. Matches
  // the joint spacing table in the control-joint guide on the homepage.
  function jointTargetFt(thicknessIn) {
    return Math.min(Math.max(thicknessIn, 3) * sd('jointRatio', 2.5), sd('jointCapFt', 15));
  }

  const SIMPLIFY_ABOVE_FT = 200;
  const SIMPLIFIED_MAX_LINES = 60;

  // At most `max` evenly picked entries of a list.
  function thin(list, max) {
    const step = Math.ceil(list.length / max);
    return step > 1 ? list.filter((_, i) => i % step === 0) : list;
  }

  function slabGeometry(r) {
    const d = r.dimensions;
    const imp = r.isImperial;
    const lengthFt = d.lengthFt;
    const widthFt = d.widthFt;
    const thicknessIn = d.thicknessIn;
    const type = r.detail.reinforcement.type;
    const spacingSel = $('#calc-rebar-spacing');
    const spacingIn = spacingSel ? parseFloat(spacingSel.value) || 18 : 18;
    const coverFt = EDGE_COVER_FT;

    const geo = { lengthFt, widthFt, thicknessIn, type, spacingIn, quantity: d.quantity, imp };
    geo.xBars = []; // bars running along the length (drawn horizontal), y positions
    geo.yBars = []; // bars running along the width (drawn vertical), x positions
    geo.chairs = [];
    geo.chairCount = 0;
    geo.barLinFt = 0;
    // Above this size the plan shows only some of the bars and joints, which
    // would blur together anyway and slow the page down. Every quantity still
    // counts all of them.
    geo.simplified = Math.max(lengthFt, widthFt) > SIMPLIFY_ABOVE_FT;

    if (type === 'rebar' && lengthFt > 2 * coverFt && widthFt > 2 * coverFt) {
      const sp = spacingIn / 12;
      geo.xBars = Rules.barPositions(widthFt, sp, coverFt);
      geo.yBars = Rules.barPositions(lengthFt, sp, coverFt);
      geo.barLinFt = geo.xBars.length * (lengthFt - 2 * coverFt) + geo.yBars.length * (widthFt - 2 * coverFt);
      // Chairs at grid intersections, every k-th bar so they land 3-4 ft apart.
      const k = Math.max(1, Math.round(42 / spacingIn));
      geo.chairEveryFt = (k * spacingIn) / 12;
      const pick = (arr) => {
        const out = arr.filter((_, i) => i % k === 0);
        if (out[out.length - 1] !== arr[arr.length - 1] && arr[arr.length - 1] - out[out.length - 1] > geo.chairEveryFt / 2) {
          out.push(arr[arr.length - 1]);
        }
        return out;
      };
      const chairX = pick(geo.yBars);
      const chairY = pick(geo.xBars);
      geo.chairCount = chairX.length * chairY.length;
      if (!geo.simplified) chairX.forEach(x => chairY.forEach(y => geo.chairs.push([x, y])));
    }

    const target = jointTargetFt(thicknessIn);
    geo.jointTargetFt = target;
    // Keep panels close to square (no more than 1.5:1), which on narrow
    // walkways means joints every 1 to 1.5 times the width.
    const panels = (span, limit) => Math.max(1, Math.ceil(span / limit - 1e-9));
    geo.panelsW = panels(widthFt, target);
    geo.panelsL = panels(lengthFt, Math.min(target, 1.5 * widthFt / geo.panelsW));
    geo.panelsW = panels(widthFt, Math.min(target, 1.5 * lengthFt / geo.panelsL));
    geo.panelLFt = lengthFt / geo.panelsL;
    geo.panelWFt = widthFt / geo.panelsW;
    geo.jointLinFt = (geo.panelsL - 1) * widthFt + (geo.panelsW - 1) * lengthFt;
    return geo;
  }

  function fmtLen(ft, imp) {
    if (imp) return `${parseFloat(ft.toFixed(1))} ft`;
    return `${(ft * FEET_TO_METERS).toFixed(2)} m`;
  }

  function buildBlueprintSVG(r) {
    const g = slabGeometry(r);
    const W = 820;
    const padX = 70;
    const top = 92;
    const maxW = W - 2 * padX;
    const maxH = 440;
    const scale = Math.min(maxW / g.lengthFt, maxH / g.widthFt);
    const sw = g.lengthFt * scale;
    const sh = g.widthFt * scale;
    const x0 = (W - sw) / 2;
    const y0 = top;
    const legendY = y0 + sh + 64;
    const H = legendY + 70;
    const X = (ft) => (x0 + ft * scale).toFixed(1);
    const Y = (ft) => (y0 + ft * scale).toFixed(1);
    const font = 'font-family="Arial, Helvetica, sans-serif"';

    const thickLabel = g.imp ? `${parseFloat(g.thicknessIn.toFixed(1))} in` : `${(g.thicknessIn * 2.54).toFixed(1)} cm`;
    let reinfLabel = 'plain concrete (no reinforcement)';
    if (g.type === 'rebar') reinfLabel = g.barLinFt > 0 ? `#4 rebar @ ${g.spacingIn} in o.c. each way` : `too narrow for rebar with ${sd('edgeCoverIn', 3)} in of edge cover`;
    else if (g.type === 'mesh') reinfLabel = '6x6 welded wire mesh';
    else if (g.type === 'custom') reinfLabel = 'custom reinforcement';

    const maxLines = g.simplified ? SIMPLIFIED_MAX_LINES : Infinity;

    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H.toFixed(0)}" width="${W}" height="${H.toFixed(0)}" role="img" aria-label="Scaled slab plan">`);
    parts.push(`<rect x="0" y="0" width="${W}" height="${H.toFixed(0)}" fill="#ffffff"/>`);
    parts.push(`<text x="${padX - 40}" y="34" ${font} font-size="19" font-weight="700" fill="#0f172a">Slab Plan: ${esc(fmtLen(g.lengthFt, g.imp))} x ${esc(fmtLen(g.widthFt, g.imp))}, ${esc(thickLabel)} thick</text>`);
    parts.push(`<text x="${padX - 40}" y="56" ${font} font-size="13" fill="#475569">${esc(reinfLabel)}${g.quantity > 1 ? ` | drawing shows 1 of ${g.quantity} identical slabs` : ''}</text>`);

    // Slab body
    parts.push(`<rect x="${X(0)}" y="${Y(0)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" fill="#f1f5f9" stroke="#0f172a" stroke-width="2.5"/>`);

    // Mesh: light 6-inch hatch (drawn every 6 in, thinned out on big slabs)
    if (g.type === 'mesh') {
      const step = Math.max(0.5, Math.ceil(Math.max(g.lengthFt, g.widthFt) / 0.5 / 120) * 0.5);
      for (let x = step; x < g.lengthFt; x += step) parts.push(`<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(g.widthFt)}" stroke="#a78bfa" stroke-width="0.6"/>`);
      for (let y = step; y < g.widthFt; y += step) parts.push(`<line x1="${X(0)}" y1="${Y(y)}" x2="${X(g.lengthFt)}" y2="${Y(y)}" stroke="#a78bfa" stroke-width="0.6"/>`);
    }

    // Rebar grid
    if (g.type === 'rebar') {
      const c = EDGE_COVER_FT;
      thin(g.xBars, maxLines).forEach(y => parts.push(`<line x1="${X(c)}" y1="${Y(y)}" x2="${X(g.lengthFt - c)}" y2="${Y(y)}" stroke="#7c3aed" stroke-width="1.3"/>`));
      thin(g.yBars, maxLines).forEach(x => parts.push(`<line x1="${X(x)}" y1="${Y(c)}" x2="${X(x)}" y2="${Y(g.widthFt - c)}" stroke="#7c3aed" stroke-width="1.3"/>`));
      g.chairs.forEach(p => parts.push(`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.6" fill="#f59e0b" stroke="#92400e" stroke-width="1"/>`));
    }

    // Control joints
    const stepL = Math.max(1, Math.ceil(g.panelsL / maxLines));
    const stepW = Math.max(1, Math.ceil(g.panelsW / maxLines));
    for (let i = stepL; i < g.panelsL; i += stepL) {
      const x = i * g.panelLFt;
      parts.push(`<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(g.widthFt)}" stroke="#dc2626" stroke-width="2" stroke-dasharray="9 6"/>`);
    }
    for (let j = stepW; j < g.panelsW; j += stepW) {
      const y = j * g.panelWFt;
      parts.push(`<line x1="${X(0)}" y1="${Y(y)}" x2="${X(g.lengthFt)}" y2="${Y(y)}" stroke="#dc2626" stroke-width="2" stroke-dasharray="9 6"/>`);
    }

    // Dimension callouts: length above, width on the left
    const dimY = y0 - 16;
    parts.push(`<line x1="${X(0)}" y1="${dimY}" x2="${X(g.lengthFt)}" y2="${dimY}" stroke="#334155" stroke-width="1.2"/>`);
    parts.push(`<line x1="${X(0)}" y1="${dimY - 6}" x2="${X(0)}" y2="${dimY + 6}" stroke="#334155" stroke-width="1.2"/>`);
    parts.push(`<line x1="${X(g.lengthFt)}" y1="${dimY - 6}" x2="${X(g.lengthFt)}" y2="${dimY + 6}" stroke="#334155" stroke-width="1.2"/>`);
    parts.push(`<text x="${(x0 + sw / 2).toFixed(1)}" y="${dimY - 6}" ${font} font-size="13" font-weight="700" fill="#0f172a" text-anchor="middle" paint-order="stroke" stroke="#ffffff" stroke-width="4">${esc(fmtLen(g.lengthFt, g.imp))}</text>`);
    const dimX = x0 - 16;
    parts.push(`<line x1="${dimX}" y1="${Y(0)}" x2="${dimX}" y2="${Y(g.widthFt)}" stroke="#334155" stroke-width="1.2"/>`);
    parts.push(`<line x1="${dimX - 6}" y1="${Y(0)}" x2="${dimX + 6}" y2="${Y(0)}" stroke="#334155" stroke-width="1.2"/>`);
    parts.push(`<line x1="${dimX - 6}" y1="${Y(g.widthFt)}" x2="${dimX + 6}" y2="${Y(g.widthFt)}" stroke="#334155" stroke-width="1.2"/>`);
    const wy = (y0 + sh / 2).toFixed(1);
    parts.push(`<text x="${dimX - 8}" y="${wy}" ${font} font-size="13" font-weight="700" fill="#0f172a" text-anchor="middle" transform="rotate(-90 ${dimX - 8} ${wy})">${esc(fmtLen(g.widthFt, g.imp))}</text>`);

    // Panel size label below the slab
    const panelTxt = (g.panelsL * g.panelsW > 1)
      ? `Saw-cut joints make ${g.panelsL * g.panelsW} panels of ${fmtLen(g.panelLFt, g.imp)} x ${fmtLen(g.panelWFt, g.imp)}`
      : `No interior joints needed (both sides within ${fmtLen(g.jointTargetFt, g.imp)})`;
    parts.push(`<text x="${(x0 + sw / 2).toFixed(1)}" y="${(y0 + sh + 26).toFixed(1)}" ${font} font-size="13" fill="#334155" text-anchor="middle">${esc(panelTxt)}</text>`);

    // Legend
    let lx = padX - 40;
    const ly = legendY;
    parts.push(`<line x1="${lx}" y1="${ly}" x2="${lx + 30}" y2="${ly}" stroke="#dc2626" stroke-width="2" stroke-dasharray="9 6"/><text x="${lx + 38}" y="${ly + 4}" ${font} font-size="12" fill="#334155">Control joint (saw cut 1/4 of depth)</text>`);
    lx += 260;
    if (g.type === 'rebar' && g.barLinFt > 0) {
      parts.push(`<line x1="${lx}" y1="${ly}" x2="${lx + 30}" y2="${ly}" stroke="#7c3aed" stroke-width="1.6"/><text x="${lx + 38}" y="${ly + 4}" ${font} font-size="12" fill="#334155">#4 rebar, ${sd('edgeCoverIn', 3)} in edge cover</text>`);
      lx += 200;
      if (!g.simplified) parts.push(`<circle cx="${lx + 8}" cy="${ly}" r="4" fill="#f59e0b" stroke="#92400e"/><text x="${lx + 20}" y="${ly + 4}" ${font} font-size="12" fill="#334155">Support chair (~${parseFloat(g.chairEveryFt.toFixed(1))} ft grid)</text>`);
    } else if (g.type === 'mesh') {
      parts.push(`<line x1="${lx}" y1="${ly}" x2="${lx + 30}" y2="${ly}" stroke="#a78bfa" stroke-width="1"/><text x="${lx + 38}" y="${ly + 4}" ${font} font-size="12" fill="#334155">Welded wire mesh (not to scale)</text>`);
    }
    parts.push(`<text x="${padX - 40}" y="${ly + 38}" ${font} font-size="11" fill="#64748b">slabcostcalculator.com | planning sketch only, not a stamped structural drawing${g.simplified ? ' | large slab: only some bars and joints are drawn' : ''}</text>`);
    parts.push('</svg>');
    return { svg: parts.join(''), geo: g };
  }

  function renderBlueprint() {
    const wrap = $('#blueprint-wrap');
    if (!wrap || !lastResult) return;
    const png = $('#btn-blueprint-png');
    if (png) png.disabled = !lastResult.valid;
    if (!lastResult.valid) {
      wrap.innerHTML = '<p class="calc-field-note">Fix the highlighted fields to draw the slab.</p>';
      $('#blueprint-summary').innerHTML = '';
      return;
    }
    const out = buildBlueprintSVG(lastResult);
    wrap.innerHTML = out.svg;
    const g = out.geo;
    const cards = [];
    cards.push(['Control joints', `${fmtLen(g.jointLinFt * g.quantity, g.imp)} of saw cut`, `Target spacing ${fmtLen(g.jointTargetFt, g.imp)} for ${g.imp ? parseFloat(g.thicknessIn.toFixed(1)) + ' in' : (g.thicknessIn * 2.54).toFixed(1) + ' cm'} thickness`]);
    if (g.type === 'rebar' && g.barLinFt > 0) {
      const linFt = g.barLinFt * g.quantity;
      // +10% for lap splices (40 bar diameters = 20 in for #4) and offcuts.
      const sticks = Math.ceil(+((linFt * (1 + SPLICE_ALLOWANCE)) / 20).toFixed(6));
      cards.push(['Rebar', g.imp ? `${Math.round(linFt).toLocaleString('en-US')} lin ft of #4` : `${Math.round(linFt * FEET_TO_METERS).toLocaleString('en-US')} m of #4 (12 mm)`, `About ${sticks} x 20-ft bars incl. ~${Math.round(SPLICE_ALLOWANCE * 100)}% for laps (${sd('lapBarDiameters', 40)} bar diameters, ${sd('lapInNo4', 20)} in for #4) and waste`]);
      cards.push(['Support chairs', `${(g.chairCount * g.quantity).toLocaleString('en-US')} chairs`, 'Hold bars at mid-depth of the slab']);
    }
    $('#blueprint-summary').innerHTML = cards.map(c => `<div class="quantity-card"><div class="quantity-card-label">${esc(c[0])}</div><div class="quantity-card-value tool-card-value">${esc(c[1])}</div><div class="quantity-card-note">${esc(c[2])}</div></div>`).join('');
  }

  function downloadBlueprintPNG() {
    if (!lastResult || !lastResult.valid) return;
    const out = buildBlueprintSVG(lastResult);
    const img = new Image();
    const scale = 2;
    img.onload = function () {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(function (blob) {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const d = lastResult.dimensions;
        a.href = url;
        a.download = `slab-blueprint-${d.length}x${d.width}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'image/png');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out.svg);
  }

  /* ========================= 3. BID CHECKER ============================= */

  // Verdicts and benchmark are shared with the quote comparison
  // (assets/js/cost-rules.js), so one quote always gets one verdict.
  const BID_TIERS = Rules.BID_TIERS;

  // How a price sits against the estimate, e.g. "12% above".
  function gapText(quote, estimate) {
    const pct = (quote - estimate) / estimate * 100;
    if (Math.abs(quote - estimate) < 0.005) return '<strong>matches</strong>';
    const size = Math.abs(pct) < 0.5 ? 'less than 1%' : `${Math.abs(pct).toFixed(0)}%`;
    return `is <strong>${size} ${pct > 0 ? 'above' : 'below'}</strong>`;
  }

  // Do the entered line items add up to the quote? `entered` holds NaN for
  // blank fields.
  function itemSumNote(entered, quote) {
    const typed = entered.filter(v => Number.isFinite(v));
    if (!typed.some(v => v > 0)) return '';
    const sum = typed.reduce((a, v) => a + v, 0);
    const gap = quote - sum;
    if (Math.abs(gap) < 1) return '';
    if (gap < 0) return `The line items add up to <strong>${money(sum)}</strong>, which is <strong>${money(-gap)} more</strong> than the ${money(quote)} quote. Check the numbers, or ask whether a discount was applied.`;
    if (typed.length < entered.length) return `The line items you entered cover <strong>${money(sum)}</strong> of the ${money(quote)} quote. The other <strong>${money(gap)}</strong> is not itemized yet.`;
    return `The line items add up to <strong>${money(sum)}</strong>, which is <strong>${money(gap)} less</strong> than the ${money(quote)} quote. Ask what the rest covers (overhead, profit, permits).`;
  }

  function renderBid() {
    const box = $('#bid-result');
    const scope = $('#bid-scope-line');
    if (!box || !lastResult) return;
    const r = lastResult;
    const d = r.dimensions;
    const b = Rules.bidBenchmark(r);
    const dimTxt = r.isImperial ? `${d.length} x ${d.width} ft, ${d.thickness} in thick` : `${d.length} x ${d.width} m, ${d.thickness} cm thick`;
    if (scope) {
      scope.innerHTML = !r.valid ? '' : `Benchmarking <strong>${esc(dimTxt)}</strong>${d.quantity > 1 ? ` (x${d.quantity})` : ''}, ${Math.round(d.areaSqFt).toLocaleString('en-US')} sq ft, ${esc(region.name)} rates.`;
    }

    const problems = Check.checkFields([
      [$('#bid-total'), { label: 'Quote', money: true, blank: 0 }],
      [$('#bid-item-material'), { label: 'Concrete & reinforcement', money: true, blank: 0 }],
      [$('#bid-item-labor'), { label: 'Labor', money: true, blank: 0 }],
      [$('#bid-item-base'), { label: 'Site prep', money: true, blank: 0 }],
      [$('#bid-item-other'), { label: 'Other', money: true, blank: 0 }]
    ]);
    if (!r.valid || problems.length) {
      box.innerHTML = `<p class="calc-field-note">${r.valid ? esc(problems[0]) : 'Fix the highlighted calculator fields to get a benchmark for this slab.'}</p>`;
      return;
    }
    const quote = parseFloat($('#bid-total').value);
    if (!(quote > 0) || !(b.direct > 0)) {
      box.innerHTML = `<p class="calc-field-note">Our estimate for this slab: <strong>${money(b.direct)}</strong> in direct costs, or up to <strong>${money(b.high)}</strong> with a 25% contractor markup for overhead and profit. It is a modelled figure, not a survey of local bids, and it leaves out your contingency.</p>`;
      return;
    }

    const tier = Rules.gradeBid(quote, b);

    // Meter: five equal zones; the marker is interpolated inside its zone.
    const edges = [0, b.nonLabor, b.direct, b.high, b.over, b.over * 1.3];
    const zi = BID_TIERS.indexOf(tier);
    const lo = edges[zi];
    const hi = edges[zi + 1];
    const frac = Math.min(1, Math.max(0, (quote - lo) / Math.max(1, hi - lo)));
    const pos = (zi + frac) / 5 * 100;
    const perSqFt = quote / d.areaSqFt;

    let html = `<div class="bid-grade ${tier.cls}"><span class="bid-grade-dot"></span>${esc(tier.label)}</div>`;
    html += `<div class="bid-meter" aria-hidden="true">${BID_TIERS.map(t => `<span class="bid-zone ${t.cls}"></span>`).join('')}<span class="bid-marker" style="left:${pos.toFixed(1)}%"></span></div>`;
    html += `<div class="bid-meter-labels"><span style="left:20%">${money(b.nonLabor)}<br>non-labor</span><span style="left:40%">${money(b.direct)}<br>direct cost</span><span style="left:60%">${money(b.high)}<br>+25%</span><span style="left:80%">${money(b.over)}<br>+62.5%</span></div>`;
    html += `<p class="bid-verdict">Your quote of <strong>${money(quote)}</strong> (${money(perSqFt, 2)}/sq ft) ${gapText(quote, b.direct)} the ${money(b.direct)} direct cost we estimate for this scope. `;
    if (tier.key === 'low') html += 'That is less than everything except labor costs at your prices (concrete, steel, base, forms, finish, delivery), so ask what is left out and get the scope in writing.';
    else if (tier.key === 'great') html += 'It leaves little or no room for overhead and profit. Confirm the scope and the crew\'s references.';
    else if (tier.key === 'fair') html += 'It is inside our range: direct cost plus up to 25% markup for overhead and profit (a 20% margin).';
    else if (tier.key === 'premium') html += 'Hard access, a pump, a rush date, a small-job minimum or higher local prices can explain this. Ask for an itemized bid.';
    else html += 'That is more than 30% above the top of our range. Ask for a breakdown and compare it with at least two more quotes.';
    html += '</p><p class="calc-field-note">Our estimate is modelled from the prices in the calculator, not from a survey of local bids. It leaves out your contingency and any markup you set in the calculator.</p>';

    // Where the money sits
    const rows = [
      ['material', 'Concrete & reinforcement', '#bid-item-material'],
      ['labor', 'Labor (placing & basic finishing)', '#bid-item-labor'],
      ['base', 'Site prep, base, forms & vapor barrier', '#bid-item-base'],
      ['other', 'Other (finish, delivery, pump, demo)', '#bid-item-other']
    ];
    const entered = rows.map(rw => parseFloat($(rw[2]).value));
    const anyItem = entered.some(v => v > 0);
    html += '<table class="boq-table bid-table"><thead><tr><th>Scope</th><th style="text-align:right;">Our estimate</th>';
    html += anyItem ? '<th style="text-align:right;">Bid</th><th style="text-align:right;">Difference</th>' : '<th style="text-align:right;">Share</th>';
    html += '</tr></thead><tbody>';
    let worst = null;
    rows.forEach((rw, i) => {
      const bench = b.cats[rw[0]];
      html += `<tr><td>${esc(rw[1])}</td><td style="text-align:right;">${money(bench)}</td>`;
      if (anyItem) {
        const v = entered[i];
        if (v > 0) {
          const diff = v - bench;
          const pct = bench > 0 ? diff / bench * 100 : null;
          const flag = pct !== null && pct > 30;
          if (flag && (!worst || diff > worst.diff)) worst = { name: rw[1], diff: diff, pct: pct };
          html += `<td style="text-align:right;">${money(v)}</td><td style="text-align:right;" class="${flag ? 'bid-flag' : ''}">${diff >= 0 ? '+' : '-'}${money(Math.abs(diff))}${pct !== null ? ` (${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%)` : ''}</td>`;
        } else {
          html += '<td style="text-align:right;">-</td><td></td>';
        }
      } else {
        html += `<td style="text-align:right;">${(bench / b.direct * 100).toFixed(0)}%</td>`;
      }
      html += '</tr>';
    });
    html += `<tr class="total-row"><td><strong>Total</strong></td><td style="text-align:right;"><strong>${money(b.direct)}</strong></td>`;
    html += anyItem ? `<td style="text-align:right;"><strong>${money(quote)}</strong></td><td style="text-align:right;"><strong>${quote - b.direct >= 0 ? '+' : '-'}${money(Math.abs(quote - b.direct))}</strong></td>` : '<td style="text-align:right;">100%</td>';
    html += '</tr></tbody></table>';
    const sumNote = itemSumNote(entered, quote);
    if (sumNote) html += `<p class="bid-verdict bid-sum-note">${sumNote}</p>`;
    if (anyItem && worst) {
      html += `<p class="bid-verdict">The largest gap is in <strong>${esc(worst.name)}</strong>: ${money(worst.diff)} (${worst.pct.toFixed(0)}%) over our estimate. Ask the contractor to explain that line.</p>`;
    } else if (!anyItem && quote > b.high) {
      html += `<p class="calc-field-note">The bid is ${money(quote - b.direct)} over the direct cost. Enter its line items above to see which part is furthest from our estimate.</p>`;
    }
    box.innerHTML = html;
  }

  /* ======================= 4. POUR-DAY WEATHER ========================== */

  // Surface evaporation rate, Uno (1998) form of the Menzel/ACI 305
  // nomograph: E [kg/m2/h] = 5((Tc+18)^2.5 - r(Ta+18)^2.5)(V+4) x 1e-6,
  // T in C, r = RH/100, V wind in km/h. Concrete temp taken equal to air.
  function evaporationRate(tempC, rh, windKmh) {
    // The formula stops at -18°C (0°F), where evaporation is practically nil.
    const t = Math.pow(Math.max(0, tempC + 18), 2.5);
    const e = 5 * (t - (rh / 100) * t) * (windKmh + 4) * 1e-6;
    return Math.max(0, e);
  }

  function renderWeather() {
    const box = $('#wx-result');
    if (!box) return;
    const imp = !lastResult || lastResult.isImperial;
    const tempLimits = imp ? WX_LIMITS.tempF : WX_LIMITS.tempF.map(f => Math.round((f - 32) * 5 / 9));
    const windLimits = imp ? WX_LIMITS.windMph : WX_LIMITS.windMph.map(m => Math.round(m * 1.609344));
    const problems = Check.checkFields([
      [$('#wx-temp'), { label: 'Temperature', min: tempLimits[0], max: tempLimits[1], unit: imp ? '°F' : '°C' }],
      [$('#wx-rh'), { label: 'Humidity', min: WX_LIMITS.humidity[0], max: WX_LIMITS.humidity[1], unit: '%' }],
      [$('#wx-wind'), { label: 'Wind speed', min: windLimits[0], max: windLimits[1], unit: imp ? 'mph' : 'km/h' }]
    ]);
    if (problems.length) {
      box.innerHTML = `<p class="calc-field-note">${esc(problems[0])}</p>`;
      return;
    }
    const tIn = Check.read($('#wx-temp'));
    const rh = Check.read($('#wx-rh'));
    const wind = Check.read($('#wx-wind'));
    const tF = imp ? tIn : tIn * 9 / 5 + 32;
    const tC = imp ? (tIn - 32) * 5 / 9 : tIn;
    const windKmh = imp ? wind * 1.609344 : wind;
    const eKg = evaporationRate(tC, rh, windKmh);
    const eLb = eKg * 0.2048;

    const notices = [];
    const lim = `${WX.concreteLimit[0]} to ${WX.concreteLimit[1]}°F`;
    if (tF <= WX.cold) {
      notices.push(['wx-cold', 'Cold-weather concreting (ACI 306R)',
        `At or below ${WX.cold}°F (${fToC(WX.cold)}°C) ACI 306R cold-weather practice applies. Cold weather slows cement hydration. Use Type III high-early cement or a non-chloride accelerator (calcium chloride corrodes rebar and mesh), never place on frozen or frosted ground, and cover with insulated curing blankets for 3 to 7 days. The concrete must not freeze before it reaches about 500 psi, which takes roughly 2 days at 50°F; ACI 306R calls for keeping thin slabs at 55°F or warmer through that period.`]);
    } else if (tF < WX.cool) {
      notices.push(['wx-cool', 'Cool-weather pouring notice',
        `Below ${WX.cool}°F (${fToC(WX.cool)}°C) cement hydration slows sharply, so set and saw-cut times stretch and early strength drops. Recommend Type III high-early cement or a non-chloride accelerator plus thermal curing blankets for 3 to 7 days to prevent freezing if nights drop toward ${WX.cold}°F (${fToC(WX.cold)}°C), where ACI 306R cold-weather rules begin.`]);
    } else if (tF > WX.hot) {
      notices.push(['wx-hot', 'Hot-weather concreting (ACI 305R)',
        'High heat causes rapid moisture evaporation and plastic shrinkage cracking, speeds up setting and lowers long-term strength. Recommend pouring at dawn, using a set retarder, wetting the base (no standing water), and applying curing compound right after finishing. ' + (tF > WX.concreteLimit[1] ? `Above ${WX.concreteLimit[1]}°F many specifications limit fresh concrete temperature to ${lim}; ask the plant about chilled water or ice in the mix.` : `Many specifications limit fresh concrete to ${lim} at placement.`)]);
    } else {
      notices.push(['wx-good', 'Good pouring temperature',
        `Between ${WX.cool}°F and ${WX.hot}°F (${fToC(WX.cool)} to ${fToC(WX.hot)}°C) concrete sets and gains strength normally. Keep the surface moist or use curing compound for at least 7 days.`]);
    }

    let evapCls = 'wx-good';
    let evapTxt = 'Low plastic shrinkage risk.';
    if (eLb >= WX.evap) {
      evapCls = 'wx-hot';
      evapTxt = 'Above the 0.2 lb/ft²/h (1.0 kg/m²/h) level where ACI 305R expects plastic shrinkage cracking. Use windbreaks or sunshades, fog-mist or spray an evaporation retarder between finishing passes, and start curing immediately.';
    } else if (eLb >= 0.1) {
      evapCls = 'wx-cool';
      evapTxt = 'Moderate. Above 0.1 lb/ft²/h, low water-cement mixes and fiber-free slabs can still crack; keep evaporation retarder and curing compound on hand.';
    }
    const evapVal = imp ? `${eLb.toFixed(2)} lb/ft²/h` : `${eKg.toFixed(2)} kg/m²/h`;
    notices.push([evapCls, `Evaporation rate: ${evapVal}`, evapTxt + ' (Estimate assumes concrete temperature equals air temperature; warmer concrete evaporates faster.)']);

    box.innerHTML = notices.map(n => `<div class="wx-notice ${n[0]}"><strong>${esc(n[1])}</strong><p>${esc(n[2])}</p></div>`).join('');
  }

  function bindWeather() {
    ['#wx-temp', '#wx-rh', '#wx-wind'].forEach(id => {
      const el = $(id);
      if (el) el.addEventListener('input', renderWeather);
    });
    root.querySelectorAll('[data-wx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const imp = !lastResult || lastResult.isImperial;
        const presets = { cold: [38, 70, 8], mild: [70, 50, 8], hot: [95, 25, 15] };
        const p = presets[btn.getAttribute('data-wx')];
        $('#wx-temp').value = imp ? p[0] : Math.round((p[0] - 32) * 5 / 9);
        $('#wx-rh').value = p[1];
        $('#wx-wind').value = imp ? p[2] : Math.round(p[2] * 1.609344);
        renderWeather();
      });
    });
  }

  function syncWeatherUnits(imp) {
    const unitWas = root.getAttribute('data-wx-unit') || 'imperial';
    const unitNow = imp ? 'imperial' : 'metric';
    if (unitWas === unitNow) return;
    const t = $('#wx-temp');
    const w = $('#wx-wind');
    const tv = parseFloat(t.value);
    const wv = parseFloat(w.value);
    if (!isNaN(tv)) t.value = imp ? Math.round(tv * 9 / 5 + 32) : Math.round((tv - 32) * 5 / 9);
    if (!isNaN(wv)) w.value = imp ? Math.round(wv / 1.609344) : Math.round(wv * 1.609344);
    root.querySelectorAll('.wx-temp-unit').forEach(el => { el.textContent = imp ? '°F' : '°C'; });
    root.querySelectorAll('.wx-wind-unit').forEach(el => { el.textContent = imp ? 'mph' : 'km/h'; });
    root.setAttribute('data-wx-unit', unitNow);
  }

  /* ========================= LIVE ESTIMATE PANEL ========================= */
  // The results column is a sticky panel beside the inputs (desktop) and a
  // bottom sheet opened from a fixed estimate bar (phones). Everything here
  // only displays figures from the engine's result object.

  const SHEET_MAX = 900; // px; matches the single-column breakpoint in calculator.css
  let prevRows = null;
  let prevScope = null;
  let prevTotal = null;
  let calcInView = false;
  let panelInView = false;

  function isPhoneLayout() { return window.innerWidth <= SHEET_MAX; }

  function flash(el) {
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth; // restart the animation
    el.classList.add('is-flash');
  }

  function scopeCosts(r) {
    const d = r.detail;
    return {
      site: d.excavation.cost + d.gravel.cost,
      forms: d.forms.cost + d.vaporBarrier.cost,
      reinforce: d.reinforcement.cost,
      finish: d.finishing.cost,
      labor: d.labor.cost,
      delivery: d.delivery.cost + d.pump.cost + d.equipment.cost,
      demo: d.demolition.cost
    };
  }

  // Line items are matched by category + the label before its "(qty)" part,
  // so a row flashes when its own cost moves.
  function rowKey(it) { return it.category + '|' + String(it.name).split(' (')[0]; }

  function renderLivePanel() {
    const r = lastResult;
    if (!r) return;
    const total = r.costs.totalEstimatedCost;

    const costs = scopeCosts(r);
    root.querySelectorAll('[data-scope-cost]').forEach(el => {
      const key = el.getAttribute('data-scope-cost');
      const v = costs[key] || 0;
      el.textContent = !r.valid ? '–' : (v > 0 ? money(v) : 'Not included');
      el.classList.toggle('is-zero', !(v > 0));
      if (prevScope && Math.abs((prevScope[key] || 0) - v) > 0.005) flash(el);
    });

    const rows = {};
    r.items.forEach(it => { rows[rowKey(it)] = (rows[rowKey(it)] || 0) + it.cost; });
    const body = $('#boq-table-body');
    if (body && prevRows) {
      const trs = body.querySelectorAll('tr');
      r.items.forEach((it, i) => {
        const k = rowKey(it);
        if (!(k in prevRows) || Math.abs(prevRows[k] - rows[k]) > 0.005) flash(trs[i]);
      });
    }

    const bt = $('#bar-total');
    const by = $('#bar-yards');
    const bb = $('#bar-bags');
    if (bt) bt.textContent = r.valid ? money(total) : '–';
    if (by) by.textContent = !r.valid ? '–' : r.isImperial ? `${r.dimensions.orderCubicYds.toFixed(2)} yd³` : `${r.dimensions.orderCubicM.toFixed(2)} m³`;
    if (bb) bb.textContent = !r.valid ? 'check the highlighted fields' : `${r.bags.totalBags} bags`;
    if (prevTotal !== null && Math.abs(prevTotal - total) > 0.005) {
      flash($('#out-total-cost'));
      flash(bt);
    }

    prevRows = rows;
    prevScope = costs;
    prevTotal = total;
  }

  function selectTab(key) {
    const tab = $('#tab-' + key);
    if (tab) tab.click();
  }

  function setBarVisible() {
    const bar = $('#live-bar');
    if (!bar) return;
    const show = isPhoneLayout() && calcInView && !panelInView && !root.classList.contains('sheet-open');
    bar.classList.toggle('is-visible', show);
    bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    const btn = bar.querySelector('.live-bar-btn');
    if (btn) btn.tabIndex = show ? 0 : -1;
    document.body.classList.toggle('has-live-bar', show);
  }

  function openSheet(tabKey) {
    if (tabKey) selectTab(tabKey);
    if (!isPhoneLayout()) {
      const panel = $('#live-estimate');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    root.classList.add('sheet-open');
    document.documentElement.classList.add('slab-sheet-lock');
    const bd = $('.live-sheet-backdrop');
    if (bd) bd.hidden = false;
    const btn = $('.live-bar-btn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    setBarVisible();
    const close = $('.live-sheet-close');
    if (close) close.focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!root.classList.contains('sheet-open')) return;
    root.classList.remove('sheet-open');
    document.documentElement.classList.remove('slab-sheet-lock');
    const bd = $('.live-sheet-backdrop');
    if (bd) bd.hidden = true;
    const btn = $('.live-bar-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    setBarVisible();
  }

  // Opens one Live Estimate tab from links such as the homepage's "Got a
  // quote?" button and tools strip (data-open-tab="bid|blueprint|...") or a
  // #check-quote URL. Phones get the bottom sheet.
  function openTab(key) {
    if (isPhoneLayout()) {
      openSheet(key);
    } else {
      selectTab(key);
      const panel = $('#live-estimate');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (key === 'bid') {
      const input = $('#bid-total');
      if (input) setTimeout(() => input.focus({ preventScroll: true }), 350);
    }
  }

  function bindLivePanel() {
    const barBtn = $('.live-bar-btn');
    if (barBtn) barBtn.addEventListener('click', () => openSheet());
    const close = $('.live-sheet-close');
    if (close) close.addEventListener('click', closeSheet);
    const bd = $('.live-sheet-backdrop');
    if (bd) bd.addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
    window.addEventListener('resize', () => {
      if (!isPhoneLayout()) closeSheet();
      setBarVisible();
    });

    document.querySelectorAll('[data-open-tab]').forEach(a => a.addEventListener('click', (ev) => {
      const key = a.getAttribute('data-open-tab');
      if (!$('#tab-' + key)) return;
      ev.preventDefault();
      openTab(key);
    }));
    if (window.location.hash === '#check-quote') setTimeout(() => openTab('bid'), 300);

    if ('IntersectionObserver' in window) {
      const panel = $('#live-estimate');
      new IntersectionObserver((entries) => {
        entries.forEach(en => { calcInView = en.isIntersecting; });
        setBarVisible();
      }).observe(root.querySelector('.calc-inputs-col') || root);
      if (panel) {
        new IntersectionObserver((entries) => {
          entries.forEach(en => { panelInView = en.isIntersecting && !root.classList.contains('sheet-open'); });
          setBarVisible();
        }, { threshold: 0.15 }).observe(panel.querySelector('.live-summary') || panel);
      }
    }
  }

  /* ============================== TABS ================================= */

  function bindTabs() {
    const tabs = Array.prototype.slice.call(root.querySelectorAll('.calc-tools-tab'));
    const select = (tab) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        select(next);
        next.focus();
      });
    });
  }

  /* ============================== INIT ================================= */

  function onUpdate(e) {
    lastResult = e.detail;
    const spacing = $('#calc-rebar-spacing');
    if (spacing) spacing.disabled = lastResult.detail.reinforcement.type !== 'rebar';
    syncWeatherUnits(lastResult.isImperial);
    // Each panel on its own: if one fails, the others still update, and the
    // failed one never keeps showing the previous slab.
    [[renderBlueprint, '#blueprint-wrap'], [renderBid, '#bid-result'], [renderWeather, '#wx-result'], [renderLivePanel, null]].forEach(([render, box]) => {
      try {
        render();
      } catch (err) {
        console.error(err);
        const wrap = box && $(box);
        if (wrap) wrap.innerHTML = '<p class="calc-field-note">This panel could not be updated for these inputs.</p>';
        const cards = box === '#blueprint-wrap' && $('#blueprint-summary');
        if (cards) cards.innerHTML = '';
      }
    });
  }

  // Register before DOMContentLoaded so the engine's first result is caught.
  document.addEventListener('slabcalc:updated', function (e) {
    if (!root) return;
    onUpdate(e);
  });

  function init() {
    root = document.getElementById('concrete-slab-calculator');
    if (!root || !document.getElementById('calc-tools')) { root = null; return; }
    buildRegionSelect();
    bindTabs();
    bindWeather();
    bindLivePanel();
    ['#bid-total', '#bid-item-material', '#bid-item-labor', '#bid-item-base', '#bid-item-other'].forEach(id => {
      const el = $(id);
      if (el) el.addEventListener('input', renderBid);
    });
    const png = $('#btn-blueprint-png');
    if (png) png.addEventListener('click', downloadBlueprintPNG);
    const reset = $('#btn-calc-reset');
    if (reset) {
      reset.addEventListener('click', () => {
        // Back to first load: empty quote, default forecast. The engine's own
        // reset ran first, so the units are already imperial again.
        ['#bid-total', '#bid-item-material', '#bid-item-labor', '#bid-item-base', '#bid-item-other', '#wx-temp', '#wx-rh', '#wx-wind'].forEach(id => {
          const el = $(id);
          if (el) el.value = el.defaultValue;
        });
        const sel = $('#calc-region');
        if (sel) sel.value = 'us';
        applyRegion('us', true);
      });
    }
    window.SlabCalculatorRegion = { key: 'us', name: REGIONS.us.name, index: 1 };
    // State pages open the calculator on their state (data-start-region),
    // and links like /#state-oh or /#metro-chi pick a location on the
    // homepage calculator (state hub, embed widget).
    const m = window.location.hash.match(/^#(state|metro)-([a-z]{2,4})$/i);
    const hash = m ? (m[1].toLowerCase() === 'state' ? 's-' + m[2].toUpperCase() : 'm-' + m[2].toLowerCase()) : '';
    const start = hash || root.getAttribute('data-start-region');
    if (start && REGIONS[start]) {
      const sel = $('#calc-region');
      if (sel) sel.value = start;
      applyRegion(start);
      if (hash) root.scrollIntoView();
    }
    const engine = window.SlabCalculatorEngine;
    if (engine && engine.getLastResult && engine.getLastResult()) onUpdate({ detail: engine.getLastResult() });
  }

  // This file is enqueued after primary-calculator.js (both deferred), so
  // its DOMContentLoaded handler runs after the engine's own. Deferred scripts
  // run while readyState is already 'interactive', so only 'complete' means
  // the event has passed: starting earlier would set a state page's local
  // prices before the engine is listening, and its total would stay national.
  if (document.readyState === 'complete') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
