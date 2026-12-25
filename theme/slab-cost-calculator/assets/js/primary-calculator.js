/**
 * CONCRETE SLAB COST CALCULATOR ENGINE
 * Production Engineering & Estimating Suite
 * Real-time reactive calculation, imperial/metric conversions, and line-item budgeting.
 */

(function () {
  'use strict';

  // Constants & Standards
  const YIELD_CUBIC_FEET_PER_YARD = 27;
  const CUBIC_FEET_TO_CUBIC_METERS = 0.028316846592;
  const CUBIC_METERS_TO_CUBIC_YARDS = 1 / (27 * CUBIC_FEET_TO_CUBIC_METERS); // 1.30795
  const SQ_FT_TO_SQ_M = 0.09290304;
  const INCHES_TO_CM = 2.54;
  const FEET_TO_METERS = 0.3048;
  const INCHES_TO_FEET = 1 / 12;
  const DENSITY_CONCRETE_LBS_PER_CUFT = (window.SLAB_DATA && window.SLAB_DATA.densityLbFt3) || 145; // ~3,915 lbs per cubic yard
  const DENSITY_CONCRETE_KG_PER_CUM = 2322;

  // Site-wide figures from inc/site-data.php (window.SLAB_DATA). The
  // fallbacks below are only used if that inline script is missing.
  const SD = window.SLAB_DATA || {};
  const sd = (key, fallback) => (SD[key] !== undefined && SD[key] !== null ? SD[key] : fallback);
  const SD_FINISH = sd('finish', {});

  // Bag standard yields (in cubic feet)
  const BAG_YIELDS = sd('bagYields', {
    '80': 0.60,
    '60': 0.45,
    '50': 0.375,
    '40': 0.30
  });

  // Typical price per bag for each size, the same figures as the price report.
  const BAG_PRICES = sd('bagPrices', { '80': 6.50, '60': 5.25, '50': 4.75, '40': 3.95 });

  // Shared number-field rules and messages (assets/js/input-checks.js).
  const Check = window.SlabInput;
  // Order step, truckloads and delivery rules (assets/js/cost-rules.js).
  const Rules = window.SlabRules;

  // Limits the calculator accepts. Thickness, quantity, markup and
  // contingency are the limits the form has always stated; the 1,000 ft side
  // is far beyond any slab priced here and keeps the blueprint responsive.
  const LIMITS = {
    sideFt: [0.1, 1000],
    thicknessIn: [1, 48],
    quantity: [1, 100],
    gravelDepthIn: [0, 120],
    laborHours: [0, 100000],
    truckCapacityYd: [1, 20],
    plantMinYd: [0, 20],
    markupPercent: 100,
    contingencyPercent: 50
  };
  // #4 bars need cover above and below; under this we ask for an engineer.
  const THIN_REBAR_SLAB_IN = 4;

  // Finish adders in $/sq ft
  const FINISH_RATES = {
    broom: SD_FINISH.broom !== undefined ? SD_FINISH.broom : 0.75,
    trowel: SD_FINISH.trowel !== undefined ? SD_FINISH.trowel : 1.25,
    exposed: SD_FINISH.exposed !== undefined ? SD_FINISH.exposed : 3.50,
    stamped: SD_FINISH.stamped !== undefined ? SD_FINISH.stamped : 7.50
  };

  // Default inputs. Reset restores every key from here.
  // Sizes, gravel depth and the ready-mix price are always kept in imperial
  // units and unrounded; the metric view only changes how they are shown, so
  // switching units never changes the slab or its price.
  const DEFAULTS = {
    unitSystem: 'imperial', // 'imperial' or 'metric'
    lengthFt: 20,
    widthFt: 20,
    thicknessIn: 4,
    quantity: 1,
    wastePercent: sd('wastePct', 10),
    materialType: 'readymix', // 'readymix' or 'bagged'
    bagSize: '80',
    bagPrice: sd('bagPrice', 6.50),
    readyMixPricePerYard: sd('readyMixPerYard', 150.00),

    // Site Preparation
    enableSitePrep: false,
    excavationCostPerSqFt: sd('excavation', 1.50),
    gravelDepthInches: sd('gravelDepthIn', 4),
    gravelPricePerYard: sd('gravelPerYard', 45.00),
    enableForms: true,
    formCostPerLinearFt: sd('forms', 2.20),
    enableVaporBarrier: true,
    vaporBarrierCostPerSqFt: sd('vapor', 0.35),
    enableDemoRemoval: false,
    demoCostPerSqFt: sd('demo', 3.50),

    // Reinforcement
    reinforcementType: 'rebar', // 'none', 'mesh', 'rebar', 'custom'
    meshCostPerSqFt: sd('mesh', 0.50),
    rebarCostPerSqFt: sd('rebar', 1.25), // #4 grid at REBAR_BASE_SPACING_IN, chairs included
    rebarSpacingIn: sd('rebarBaseSpacingIn', 18),
    customReinforceCost: 0,

    // Finish
    finishType: 'broom', // 'none', 'broom', 'trowel', 'exposed', 'stamped', 'custom'
    finishCostPerSqFt: FINISH_RATES.broom,
    finishInLabor: false, // the labor price below already covers the finish

    // Labor
    laborMode: 'sqft', // 'diy', 'sqft', 'hourly', 'flat'
    laborRatePerSqFt: sd('laborPerSqFt', 5.00),
    // A whole crew's hourly rate; 400 sq ft x 0.035 crew-hours = 14 h,
    // which at the default crew rate is close to the per-sq-ft labor.
    laborHourlyRate: sd('crewHour', 140.00),
    laborEstimatedHours: Math.round(400 * sd('crewHoursPerSqFt', 0.035)),
    laborFlatCost: sd('laborFlat', 1500),

    // Delivery & Equipment
    enableDeliveryFee: true,
    deliveryFee: sd('deliveryFee', 120.00), // whole project, unless deliveryPerLoad
    deliveryPerLoad: false,
    truckCapacityYd: sd('truckCapacityYd', [8, 10])[0],
    shortLoadFee: (sd('shortLoadFlat', [80, 200])[0] + sd('shortLoadFlat', [80, 200])[1]) / 2,
    plantMinYd: sd('commonMinYd', [5, 6])[0],
    enablePumpRental: false,
    pumpCost: sd('pump', 650.00),
    enableEquipmentRental: false,
    equipmentRentalCost: sd('equipment', 150.00),

    // Markup & Contingency
    markupPercent: 0,
    contingencyPercent: sd('contingencyPct', 5)
  };

  // State Management
  const state = Object.assign({}, DEFAULTS);

  // The rebar rate is for an 18 in grid. Steel per sq ft scales with
  // 1 / spacing, so a 12 in grid costs 1.5x and a 24 in grid 0.75x.
  const REBAR_BASE_SPACING_IN = sd('rebarBaseSpacingIn', 18);

  // Bag counts are whole bags, but volumes like 52.8 ft3 / 0.6 come out as
  // 88.00000000000001 in floating point. Trim that noise before rounding up
  // so a 12x12x4 slab needs 88 bags, not 89.
  function ceilCount(x) {
    return Math.ceil(parseFloat(x.toFixed(6)));
  }

  // Reads a number field as typed: null when blank. Out-of-range values are
  // kept so findIssues() can explain them.
  const readNum = Check.read;

  // The text last written to (or read from) the fields whose shown value is
  // rounded or converted. While a field still holds that text the visitor has
  // not edited it, so the exact stored value stays in use.
  const shown = {};

  function writeShown(el, key, value) {
    if (!el) return;
    el.value = value === null ? '' : value;
    shown[key] = el.value;
  }

  function readShown(el, key, current, toStored) {
    if (!el || el.value === shown[key]) return current;
    shown[key] = el.value;
    const v = readNum(el);
    return v === null ? null : toStored(v);
  }

  const trim = (n, decimals) => (n === null ? null : parseFloat(n.toFixed(decimals)));

  // Slab size in the units on screen: to the millimetre / 0.001 ft, so the
  // printed length x width still gives the printed area.
  function shownSize(st) {
    const metric = st.unitSystem === 'metric';
    const conv = (v, factor, decimals) => (v === null ? null : trim(metric ? v * factor : v, decimals));
    return {
      length: conv(st.lengthFt, FEET_TO_METERS, 3),
      width: conv(st.widthFt, FEET_TO_METERS, 3),
      thickness: conv(st.thicknessIn, INCHES_TO_CM, metric ? 2 : 3)
    };
  }

  // Project Type Presets (Length, Width, Thickness in standard Imperial)
  // Project presets (length, width, thickness in imperial) come from
  // inc/site-data.php; the list below is only a fallback.
  const PRESETS = sd('presets', null) || {
    'patio': { l: 12, w: 12, t: 4, name: 'Patio (12x12, 4")' },
    'walkway': { l: 30, w: 4, t: 4, name: 'Walkway (4x30, 4")' },
    'driveway': { l: 40, w: 20, t: 5, name: 'Driveway (20x40, 5")' },
    'garage': { l: 24, w: 24, t: 5, name: '2-Car Garage (24x24, 5")' },
    'shed': { l: 10, w: 10, t: 4, name: 'Shed Pad (10x10, 4")' },
    'foundation': { l: 30, w: 40, t: 6, name: 'Foundation floor (30x40, 6")' },
    'pad': { l: 8, w: 8, t: 4, name: 'Equipment Pad (8x8, 4")' }
  };

  // DOM Elements Cache
  let dom = {};

  // Last computed structured result -- THE single source of truth shared by
  // the on-screen dashboard/BOQ table (updateDOM below) and the PDF report
  // generator (assets/js/pdf-report.js, loaded after this file). Neither
  // consumer recomputes any figure independently; both read from this
  // object so the two can never disagree or drift out of reconciliation.
  let lastResult = null;
  let activePresetKey = null;
  let activePresetName = null;

  function initDOM() {
    const root = document.getElementById('concrete-slab-calculator');
    if (!root) return false;

    dom = {
      root: root,
      unitBtns: root.querySelectorAll('.unit-btn'),
      // [data-preset] only: the weather tool's Cold/Mild/Hot buttons share
      // the pill style but are not project presets.
      presetBtns: root.querySelectorAll('.preset-btn[data-preset]'),

      // Inputs
      inputLength: root.querySelector('#calc-length'),
      inputWidth: root.querySelector('#calc-width'),
      inputThickness: root.querySelector('#calc-thickness'),
      inputQuantity: root.querySelector('#calc-quantity'),
      inputWaste: root.querySelector('#calc-waste'),

      // Material
      selectMaterialType: root.querySelector('#calc-material-type'),
      rowReadyMix: root.querySelector('#row-readymix'),
      rowBagged: root.querySelector('#row-bagged'),
      inputReadyMixPrice: root.querySelector('#calc-readymix-price'),
      selectBagSize: root.querySelector('#calc-bag-size'),
      inputBagPrice: root.querySelector('#calc-bag-price'),

      // Site Prep
      chkSitePrep: root.querySelector('#chk-site-prep'),
      bodySitePrep: root.querySelector('#body-site-prep'),
      inputExcavationCost: root.querySelector('#calc-excavation-rate'),
      inputGravelDepth: root.querySelector('#calc-gravel-depth'),
      inputGravelPrice: root.querySelector('#calc-gravel-price'),
      chkForms: root.querySelector('#chk-forms'),
      inputFormCost: root.querySelector('#calc-form-cost'),
      chkVaporBarrier: root.querySelector('#chk-vapor-barrier'),
      inputVaporCost: root.querySelector('#calc-vapor-cost'),
      chkDemo: root.querySelector('#chk-demo-removal'),
      inputDemoCost: root.querySelector('#calc-demo-cost'),

      // Reinforcement
      selectReinforcement: root.querySelector('#calc-reinforce-type'),
      selectRebarSpacing: root.querySelector('#calc-rebar-spacing'),
      inputReinforceCost: root.querySelector('#calc-reinforce-cost'),

      // Finish
      selectFinish: root.querySelector('#calc-finish-type'),
      inputFinishCost: root.querySelector('#calc-finish-cost'),
      chkFinishInLabor: root.querySelector('#chk-finish-in-labor'),

      // Labor
      selectLaborMode: root.querySelector('#calc-labor-mode'),
      rowLaborSqft: root.querySelector('#row-labor-sqft'),
      rowLaborHourly: root.querySelector('#row-labor-hourly'),
      rowLaborFlat: root.querySelector('#row-labor-flat'),
      inputLaborSqft: root.querySelector('#calc-labor-sqft-rate'),
      inputLaborHourlyRate: root.querySelector('#calc-labor-hourly-rate'),
      inputLaborHours: root.querySelector('#calc-labor-hours'),
      inputLaborFlat: root.querySelector('#calc-labor-flat'),

      // Delivery & Equipment
      chkDelivery: root.querySelector('#chk-delivery-fee'),
      inputDeliveryFee: root.querySelector('#calc-delivery-amount'),
      deliveryBasis: root.querySelector('#calc-delivery-basis'),
      truckNote: root.querySelector('#calc-truck-note'),
      chkPerLoad: root.querySelector('#chk-delivery-per-load'),
      rowPerLoad: root.querySelector('#row-delivery-per-load'),
      inputTruckCapacity: root.querySelector('#calc-truck-capacity'),
      inputShortLoadFee: root.querySelector('#calc-short-load-fee'),
      inputPlantMin: root.querySelector('#calc-plant-minimum'),
      chkPump: root.querySelector('#chk-pump-rental'),
      inputPumpCost: root.querySelector('#calc-pump-amount'),
      chkEquipment: root.querySelector('#chk-equipment-rental'),
      inputEquipmentCost: root.querySelector('#calc-equipment-amount'),

      // Markup / Contingency
      inputMarkup: root.querySelector('#calc-markup-percent'),
      inputContingency: root.querySelector('#calc-contingency-percent'),

      // Outputs
      outTotalCost: root.querySelector('#out-total-cost'),
      outCostPerSqFt: root.querySelector('#out-cost-per-sqft'),
      outCostPerSqM: root.querySelector('#out-cost-per-sqm'),
      outNetCubicYards: root.querySelector('#out-net-yards'),
      outWasteCubicYards: root.querySelector('#out-waste-yards'),
      outOrderYards: root.querySelector('#out-order-yards'),
      outPricingNote: root.querySelector('#out-pricing-note'),
      outNetCubicMeters: root.querySelector('#out-net-meters'),
      outTotalBags: root.querySelector('#out-total-bags'),
      outBagNote: root.querySelector('#out-bag-note'),
      validationMsg: root.querySelector('#calc-validation-msg'),
      invalidNote: root.querySelector('#out-invalid-note'),
      thinNote: root.querySelector('#calc-thin-note'),
      foundationNote: root.querySelector('#calc-foundation-note'),
      outAreaSqFt: root.querySelector('#out-area-sqft'),
      outPerimeterFt: root.querySelector('#out-perimeter-ft'),
      outTotalWeight: root.querySelector('#out-total-weight'),

      // Breakdown Table Body
      boqTableBody: root.querySelector('#boq-table-body'),

      // Cost bar segments
      segMaterial: root.querySelector('#seg-material'),
      segLabor: root.querySelector('#seg-labor'),
      segBase: root.querySelector('#seg-base'),
      segReinforce: root.querySelector('#seg-reinforce'),
      segForms: root.querySelector('#seg-forms'),
      segOther: root.querySelector('#seg-other'),

      // Action Buttons
      btnReset: root.querySelector('#btn-calc-reset'),
      btnPrint: root.querySelector('#btn-calc-print'),
      btnCopy: root.querySelector('#btn-calc-copy'),
      btnExport: root.querySelector('#btn-calc-export'),
      toast: document.getElementById('calc-toast')
    };

    return true;
  }

  function bindEvents() {
    // Unit switchers
    if (dom.unitBtns) {
      dom.unitBtns.forEach(btn => {
        btn.addEventListener('click', function () {
          const newUnit = this.getAttribute('data-unit');
          if (newUnit !== state.unitSystem) {
            setUnitSystem(newUnit);
          }
        });
      });
    }

    // Preset Buttons
    if (dom.presetBtns) {
      dom.presetBtns.forEach(btn => {
        btn.addEventListener('click', function () {
          const presetKey = this.getAttribute('data-preset');
          applyPreset(presetKey);
          setActivePreset(this);
        });
      });
    }

    // Accordion Headers Toggle
    const accordions = dom.root.querySelectorAll('.scope-accordion');
    accordions.forEach(acc => {
      const header = acc.querySelector('.scope-header');
      if (header) {
        header.addEventListener('click', function (e) {
          const open = acc.classList.toggle('open');
          header.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
      }
    });

    // Material Dropdown Toggle
    if (dom.selectMaterialType) {
      dom.selectMaterialType.addEventListener('change', function () {
        state.materialType = this.value;
        syncConditionalRows();
        recalculate();
      });
    }

    // Labor Mode Dropdown Toggle
    if (dom.selectLaborMode) {
      dom.selectLaborMode.addEventListener('change', function () {
        state.laborMode = this.value;
        syncConditionalRows();
        recalculate();
      });
    }

    // Per-load delivery fields
    if (dom.chkPerLoad) {
      dom.chkPerLoad.addEventListener('change', function () {
        state.deliveryPerLoad = this.checked;
        syncConditionalRows();
      });
    }

    // All form input changes trigger recalculate. Scoped to the inputs
    // column so the tool panels in the Live Estimate panel (bid checker,
    // weather check) don't reset the preset label every time someone types
    // in them.
    const inputs = dom.root.querySelectorAll('.calc-inputs-col input, .calc-inputs-col select');
    inputs.forEach(input => {
      input.addEventListener('input', () => {
        syncStateFromDOM();
        recalculate();
      });
      input.addEventListener('change', () => {
        syncStateFromDOM();
        recalculate();
      });
    });

    // Action Buttons
    if (dom.btnReset) dom.btnReset.addEventListener('click', resetCalculator);
    // PDF REPORT FIX: this used to be window.print(), which hands the
    // browser's print dialog the live page DOM (styled down by print.css)
    // -- effectively a screenshot/print of the calculator screen, exactly
    // what the new report replaces. assets/js/pdf-report.js (enqueued
    // right after this file) registers window.SlabPDFReport.generate() and
    // builds a real, structured PDF straight from `lastResult` -- the same
    // object updateDOM() below used to paint the on-screen numbers, so the
    // report and the screen can never disagree. If that script failed to
    // load for any reason, this still falls back to the original
    // window.print() behavior rather than doing nothing.
    if (dom.btnPrint) {
      dom.btnPrint.addEventListener('click', function () {
        if (!ensureValid()) return;
        const report = window.SlabPDFReport;
        if (!report || typeof report.load !== 'function') {
          window.print();
          return;
        }
        // jsPDF is fetched on the first click only (see pdf-report.js).
        report.load()
          .then(function () { report.generate(lastResult || computeEstimate()); })
          .catch(function () { window.print(); });
      });
    }
    if (dom.btnCopy) dom.btnCopy.addEventListener('click', copySummaryToClipboard);
    if (dom.btnExport) dom.btnExport.addEventListener('click', exportEstimateFile);
  }

  function setUnitSystem(newUnit) {
    // Only the display changes: every stored size and price stays as it is.
    state.unitSystem = newUnit === 'metric' ? 'metric' : 'imperial';
    updateUnitLabels();
    syncDOMFromState();
    recalculate();
  }

  function updateUnitLabels() {
    dom.unitBtns.forEach(btn => {
      const on = btn.getAttribute('data-unit') === state.unitSystem;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    const isImp = state.unitSystem === 'imperial';
    dom.root.querySelectorAll('.unit-len-label').forEach(el => el.textContent = isImp ? 'ft' : 'm');
    dom.root.querySelectorAll('.unit-thick-label').forEach(el => el.textContent = isImp ? 'inches' : 'cm');
    dom.root.querySelectorAll('.unit-area-label').forEach(el => el.textContent = isImp ? 'sq. ft.' : 'm²');
    dom.root.querySelectorAll('.unit-vol-label').forEach(el => el.textContent = isImp ? 'cu. yds' : 'm³');

    // Keep the fields' own limits in the units they are shown in.
    const limit = (el, range, factor) => {
      if (!el) return;
      el.min = trim(range[0] * (isImp ? 1 : factor), 3);
      el.max = trim(range[1] * (isImp ? 1 : factor), 3);
    };
    limit(dom.inputLength, LIMITS.sideFt, FEET_TO_METERS);
    limit(dom.inputWidth, LIMITS.sideFt, FEET_TO_METERS);
    limit(dom.inputThickness, LIMITS.thicknessIn, INCHES_TO_CM);
    limit(dom.inputGravelDepth, LIMITS.gravelDepthIn, INCHES_TO_CM);
  }

  // Stays on while the visitor adjusts the size; only another preset or
  // Reset hides it.
  function showFoundationNote(on) {
    if (dom.foundationNote) dom.foundationNote.hidden = !on;
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;

    activePresetKey = key;
    activePresetName = p.name;
    showFoundationNote(key === 'foundation');

    state.lengthFt = p.l;
    state.widthFt = p.w;
    state.thicknessIn = p.t;

    syncDOMFromState();
    recalculate();
  }

  function syncStateFromDOM() {
    // Any manual edit invalidates the active preset label (the project no
    // longer matches that preset's stock dimensions/scope exactly), so the
    // PDF cover page doesn't keep claiming e.g. "Patio (12x12, 4")" after
    // the user has since changed the thickness.
    activePresetKey = null;
    activePresetName = null;

    const metric = state.unitSystem === 'metric';
    const toFt = (v) => (metric ? v / FEET_TO_METERS : v);
    const toIn = (v) => (metric ? v / INCHES_TO_CM : v);
    state.lengthFt = readShown(dom.inputLength, 'length', state.lengthFt, toFt);
    state.widthFt = readShown(dom.inputWidth, 'width', state.widthFt, toFt);
    state.thicknessIn = readShown(dom.inputThickness, 'thickness', state.thicknessIn, toIn);
    state.quantity = readNum(dom.inputQuantity);
    state.wastePercent = readNum(dom.inputWaste) || 0;

    // Materials
    state.materialType = dom.selectMaterialType ? dom.selectMaterialType.value : 'readymix';
    // The price box is labelled /yd³ or /m³ by the unit toggle; the price is
    // stored per yard either way.
    state.readyMixPricePerYard = readShown(dom.inputReadyMixPrice, 'readyMix', state.readyMixPricePerYard,
      (v) => (metric ? v / CUBIC_METERS_TO_CUBIC_YARDS : v));
    syncBagPrice();

    // Site Prep
    if (dom.chkSitePrep) state.enableSitePrep = dom.chkSitePrep.checked;
    if (dom.inputExcavationCost) state.excavationCostPerSqFt = readNum(dom.inputExcavationCost);
    state.gravelDepthInches = readShown(dom.inputGravelDepth, 'gravelDepth', state.gravelDepthInches, toIn);
    if (dom.inputGravelPrice) state.gravelPricePerYard = readNum(dom.inputGravelPrice);
    if (dom.chkForms) state.enableForms = dom.chkForms.checked;
    if (dom.inputFormCost) state.formCostPerLinearFt = readNum(dom.inputFormCost);
    if (dom.chkVaporBarrier) state.enableVaporBarrier = dom.chkVaporBarrier.checked;
    if (dom.inputVaporCost) state.vaporBarrierCostPerSqFt = readNum(dom.inputVaporCost);
    if (dom.chkDemo) state.enableDemoRemoval = dom.chkDemo.checked;
    if (dom.inputDemoCost) state.demoCostPerSqFt = readNum(dom.inputDemoCost);

    // Reinforce
    if (dom.selectReinforcement) state.reinforcementType = dom.selectReinforcement.value;
    if (dom.selectRebarSpacing) state.rebarSpacingIn = parseFloat(dom.selectRebarSpacing.value) || REBAR_BASE_SPACING_IN;
    if (dom.inputReinforceCost) state.customReinforceCost = readNum(dom.inputReinforceCost);

    // Finish
    if (dom.selectFinish) state.finishType = dom.selectFinish.value;
    if (dom.inputFinishCost) state.finishCostPerSqFt = readNum(dom.inputFinishCost);
    if (dom.chkFinishInLabor) state.finishInLabor = dom.chkFinishInLabor.checked;

    // Labor
    if (dom.selectLaborMode) state.laborMode = dom.selectLaborMode.value;
    if (dom.inputLaborSqft) state.laborRatePerSqFt = readNum(dom.inputLaborSqft);
    if (dom.inputLaborHourlyRate) state.laborHourlyRate = readNum(dom.inputLaborHourlyRate);
    if (dom.inputLaborHours) state.laborEstimatedHours = readNum(dom.inputLaborHours);
    if (dom.inputLaborFlat) state.laborFlatCost = readNum(dom.inputLaborFlat);

    // Delivery / Equip
    if (dom.chkDelivery) state.enableDeliveryFee = dom.chkDelivery.checked;
    if (dom.inputDeliveryFee) state.deliveryFee = readNum(dom.inputDeliveryFee);
    if (dom.chkPerLoad) state.deliveryPerLoad = dom.chkPerLoad.checked;
    if (dom.inputTruckCapacity) state.truckCapacityYd = readNum(dom.inputTruckCapacity);
    if (dom.inputShortLoadFee) state.shortLoadFee = readNum(dom.inputShortLoadFee);
    if (dom.inputPlantMin) state.plantMinYd = readNum(dom.inputPlantMin);
    if (dom.chkPump) state.enablePumpRental = dom.chkPump.checked;
    if (dom.inputPumpCost) state.pumpCost = readNum(dom.inputPumpCost);
    if (dom.chkEquipment) state.enableEquipmentRental = dom.chkEquipment.checked;
    if (dom.inputEquipmentCost) state.equipmentRentalCost = readNum(dom.inputEquipmentCost);

    // Markup
    if (dom.inputMarkup) state.markupPercent = readNum(dom.inputMarkup);
    if (dom.inputContingency) state.contingencyPercent = readNum(dom.inputContingency);
  }

  // Picking a bag size loads its typical price. A price the visitor typed is
  // kept, until they clear the field or press Reset.
  let bagPriceTyped = false;

  function syncBagPrice() {
    const el = dom.inputBagPrice;
    if (!el || !dom.selectBagSize) return;
    if (shown.bagPrice === undefined) shown.bagPrice = el.defaultValue;
    if (el.value !== shown.bagPrice) {
      shown.bagPrice = el.value;
      bagPriceTyped = el.value !== '';
    }
    const size = dom.selectBagSize.value;
    if (size !== state.bagSize && !bagPriceTyped && BAG_PRICES[size]) {
      writeShown(el, 'bagPrice', Number(BAG_PRICES[size]).toFixed(2));
    }
    state.bagSize = size;
    state.bagPrice = readNum(el);
  }

  function syncDOMFromState() {
    const metric = state.unitSystem === 'metric';
    const size = shownSize(state);
    writeShown(dom.inputLength, 'length', size.length);
    writeShown(dom.inputWidth, 'width', size.width);
    writeShown(dom.inputThickness, 'thickness', size.thickness);
    if (dom.inputQuantity) dom.inputQuantity.value = state.quantity === null ? '' : state.quantity;
    if (dom.inputWaste) dom.inputWaste.value = state.wastePercent;
    const price = state.readyMixPricePerYard;
    writeShown(dom.inputReadyMixPrice, 'readyMix', price === null ? null : (metric ? price * CUBIC_METERS_TO_CUBIC_YARDS : price).toFixed(2));
    const depth = state.gravelDepthInches;
    writeShown(dom.inputGravelDepth, 'gravelDepth', depth === null ? null : trim(metric ? depth * INCHES_TO_CM : depth, 2));
  }

  // Writes every remaining field (selects, checkboxes, rates) from state.
  // Used by reset so the screen matches the defaults it restores.
  function syncAllFieldsFromState() {
    syncDOMFromState();
    const set = (el, v) => { if (el) el.value = v; };
    const check = (el, v) => { if (el) el.checked = v; };
    set(dom.selectMaterialType, state.materialType);
    set(dom.selectBagSize, state.bagSize);
    writeShown(dom.inputBagPrice, 'bagPrice', state.bagPrice.toFixed(2));
    bagPriceTyped = false;
    check(dom.chkSitePrep, state.enableSitePrep);
    set(dom.inputExcavationCost, state.excavationCostPerSqFt.toFixed(2));
    set(dom.inputGravelPrice, state.gravelPricePerYard.toFixed(2));
    check(dom.chkForms, state.enableForms);
    set(dom.inputFormCost, state.formCostPerLinearFt.toFixed(2));
    check(dom.chkVaporBarrier, state.enableVaporBarrier);
    set(dom.inputVaporCost, state.vaporBarrierCostPerSqFt.toFixed(2));
    check(dom.chkDemo, state.enableDemoRemoval);
    set(dom.inputDemoCost, state.demoCostPerSqFt.toFixed(2));
    set(dom.selectReinforcement, state.reinforcementType);
    set(dom.selectRebarSpacing, String(state.rebarSpacingIn));
    set(dom.inputReinforceCost, state.customReinforceCost);
    set(dom.selectFinish, state.finishType);
    set(dom.inputFinishCost, state.finishCostPerSqFt.toFixed(2));
    check(dom.chkFinishInLabor, state.finishInLabor);
    set(dom.selectLaborMode, state.laborMode);
    set(dom.inputLaborSqft, state.laborRatePerSqFt.toFixed(2));
    set(dom.inputLaborHourlyRate, state.laborHourlyRate.toFixed(2));
    set(dom.inputLaborHours, state.laborEstimatedHours);
    set(dom.inputLaborFlat, state.laborFlatCost);
    check(dom.chkDelivery, state.enableDeliveryFee);
    set(dom.inputDeliveryFee, state.deliveryFee);
    check(dom.chkPerLoad, state.deliveryPerLoad);
    set(dom.inputTruckCapacity, state.truckCapacityYd);
    set(dom.inputShortLoadFee, state.shortLoadFee);
    set(dom.inputPlantMin, state.plantMinYd);
    check(dom.chkPump, state.enablePumpRental);
    set(dom.inputPumpCost, state.pumpCost);
    check(dom.chkEquipment, state.enableEquipmentRental);
    set(dom.inputEquipmentCost, state.equipmentRentalCost);
    set(dom.inputMarkup, state.markupPercent);
    set(dom.inputContingency, state.contingencyPercent);
    syncConditionalRows();
  }

  // Shows the price row that matches the concrete source and labor method.
  function syncConditionalRows() {
    const bagged = state.materialType === 'bagged';
    if (dom.rowReadyMix) dom.rowReadyMix.style.display = bagged ? 'none' : 'block';
    if (dom.rowBagged) dom.rowBagged.style.display = bagged ? 'grid' : 'none';
    if (dom.rowLaborSqft) dom.rowLaborSqft.style.display = state.laborMode === 'sqft' ? 'block' : 'none';
    if (dom.rowLaborHourly) dom.rowLaborHourly.style.display = state.laborMode === 'hourly' ? 'grid' : 'none';
    if (dom.rowLaborFlat) dom.rowLaborFlat.style.display = state.laborMode === 'flat' ? 'block' : 'none';
    if (dom.rowPerLoad) dom.rowPerLoad.hidden = !state.deliveryPerLoad;
    if (dom.deliveryBasis) dom.deliveryBasis.textContent = state.deliveryPerLoad ? '(per truckload)' : '(project total)';
  }

  function setActivePreset(btn) {
    if (!dom.presetBtns) return;
    dom.presetBtns.forEach(b => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /**
   * Every problem with the current inputs, as { el, message, warning }.
   * Errors block the estimate, the bid check and all exports; warnings only
   * explain a limit that was applied. Only fields that the chosen scope uses
   * are checked, so a hidden price row never blocks anything.
   */
  function findIssues() {
    const metric = state.unitSystem === 'metric';
    const issues = [];
    const add = (el, value, rule) => {
      const message = Check.problem(value, rule);
      if (message) issues.push({ el: el, message: message, warning: false });
      return !message;
    };
    // Sizes are checked in the units on screen so the message matches them.
    const size = (el, value, label, range, factor, units) => {
      const k = metric ? factor : 1;
      add(el, value === null ? null : value * k, { label: label, min: range[0] * k, max: range[1] * k, unit: units[metric ? 1 : 0] });
    };
    const price = (el, value, label) => add(el, value, { label: label, money: true });

    size(dom.inputLength, state.lengthFt, 'Length', LIMITS.sideFt, FEET_TO_METERS, ['ft', 'm']);
    size(dom.inputWidth, state.widthFt, 'Width', LIMITS.sideFt, FEET_TO_METERS, ['ft', 'm']);
    size(dom.inputThickness, state.thicknessIn, 'Thickness', LIMITS.thicknessIn, INCHES_TO_CM, ['inches', 'cm']);
    add(dom.inputQuantity, state.quantity, { label: 'Quantity', min: LIMITS.quantity[0], max: LIMITS.quantity[1], int: true });

    if (state.materialType === 'bagged') price(dom.inputBagPrice, state.bagPrice, 'Price per bag');
    else price(dom.inputReadyMixPrice, state.readyMixPricePerYard, 'Ready-mix price');

    if (state.enableSitePrep) {
      price(dom.inputExcavationCost, state.excavationCostPerSqFt, 'Excavation rate');
      size(dom.inputGravelDepth, state.gravelDepthInches, 'Gravel depth', LIMITS.gravelDepthIn, INCHES_TO_CM, ['inches', 'cm']);
      if (state.gravelDepthInches > 0) price(dom.inputGravelPrice, state.gravelPricePerYard, 'Gravel price');
    }
    if (state.enableForms) price(dom.inputFormCost, state.formCostPerLinearFt, 'Formwork cost');
    if (state.enableVaporBarrier) price(dom.inputVaporCost, state.vaporBarrierCostPerSqFt, 'Vapor barrier cost');
    if (state.enableDemoRemoval) price(dom.inputDemoCost, state.demoCostPerSqFt, 'Demolition rate');
    if (state.reinforcementType === 'custom') price(dom.inputReinforceCost, state.customReinforceCost, 'Custom reinforcement cost');
    if (state.finishType === 'custom' && !state.finishInLabor) price(dom.inputFinishCost, state.finishCostPerSqFt, 'Custom finish rate');

    if (state.laborMode === 'sqft') price(dom.inputLaborSqft, state.laborRatePerSqFt, 'Labor rate');
    if (state.laborMode === 'hourly') {
      price(dom.inputLaborHourlyRate, state.laborHourlyRate, 'Crew rate');
      add(dom.inputLaborHours, state.laborEstimatedHours, { label: 'Labor hours', min: LIMITS.laborHours[0], max: LIMITS.laborHours[1] });
    }
    if (state.laborMode === 'flat') price(dom.inputLaborFlat, state.laborFlatCost, 'Flat labor quote');

    if (state.enableDeliveryFee && state.materialType === 'readymix') {
      price(dom.inputDeliveryFee, state.deliveryFee, 'Delivery fee');
      if (state.deliveryPerLoad) {
        const yards = (el, value, label, range) => add(el, value, { label: label, min: range[0], max: range[1], unit: 'yd³' });
        yards(dom.inputTruckCapacity, state.truckCapacityYd, 'Truck capacity', LIMITS.truckCapacityYd);
        price(dom.inputShortLoadFee, state.shortLoadFee, 'Short-load fee');
        yards(dom.inputPlantMin, state.plantMinYd, 'Plant minimum', LIMITS.plantMinYd);
      }
    }
    if (state.enablePumpRental) price(dom.inputPumpCost, state.pumpCost, 'Pump cost');
    if (state.enableEquipmentRental) price(dom.inputEquipmentCost, state.equipmentRentalCost, 'Equipment cost');

    // A blank percentage means none. Above the stated limit it is capped.
    [[dom.inputMarkup, state.markupPercent, 'Markup', LIMITS.markupPercent],
      [dom.inputContingency, state.contingencyPercent, 'Contingency', LIMITS.contingencyPercent]].forEach(([el, value, label, max]) => {
      if (add(el, value, { label: label, blank: 0 }) && value > max) {
        issues.push({ el: el, message: `${label} is limited to ${max}%, so the estimate uses ${max}%.`, warning: true });
      }
    });
    return issues;
  }

  // A copy of the inputs that is always safe to calculate with: blank and
  // negative numbers become 0 and percentages stop at their limits.
  function usableInputs(hasErrors) {
    const st = Object.assign({}, state);
    Object.keys(st).forEach(key => {
      if (st[key] === null || (typeof st[key] === 'number' && st[key] < 0)) st[key] = 0;
    });
    st.markupPercent = Math.min(st.markupPercent, LIMITS.markupPercent);
    st.contingencyPercent = Math.min(st.contingencyPercent, LIMITS.contingencyPercent);
    st.readyMixPricePerM3 = st.readyMixPricePerYard * CUBIC_METERS_TO_CUBIC_YARDS;
    // Nothing is priced or measured until every error is fixed.
    if (hasErrors) st.lengthFt = st.widthFt = st.thicknessIn = st.quantity = 0;
    return st;
  }

  /**
   * SINGLE SOURCE OF TRUTH FOR ALL CALCULATIONS.
   *
   * Pure function: reads `state` (through usableInputs(), which zeroes or
   * caps anything findIssues() reports), returns one structured result
   * object, and
   * touches nothing in the DOM. This is the exact same math the calculator
   * has always run (no formula was changed by this refactor -- see the
   * PDF-report delivery notes for the audit that confirmed that). The only
   * change is that every intermediate figure (not just the handful the old
   * code echoed straight into dom.out* elements) is now captured on the
   * returned object, because the new PDF report needs to show its work --
   * area, thickness conversion, net volume, waste, order quantity, every
   * line item's own quantity/unit/rate, category subtotals, markup and
   * contingency math, and the two unit-cost figures -- using the identical
   * values the on-screen dashboard displays, not a re-derived copy.
   *
   * updateDOM() below (called from recalculate()) and
   * assets/js/pdf-report.js both consume this same object. Neither ever
   * recomputes a figure independently.
   */
  function computeEstimate() {
    const issues = findIssues();
    const hasErrors = issues.some(it => !it.warning);
    const st = usableInputs(hasErrors);
    const isImp = st.unitSystem === 'imperial';
    const size = shownSize(st);

    // 1. Area & Perimeter
    const areaSqFt = st.lengthFt * st.widthFt * st.quantity;
    const areaSqM = areaSqFt * SQ_FT_TO_SQ_M;
    const perimeterFt = 2 * (st.lengthFt + st.widthFt) * st.quantity;
    const perimeterM = perimeterFt * FEET_TO_METERS;

    // 2. Net Volume Calculations
    const thicknessFt = st.thicknessIn * INCHES_TO_FEET;
    const thicknessM = thicknessFt * FEET_TO_METERS;
    const netCubicFt = areaSqFt * thicknessFt;
    const netCubicYds = netCubicFt / YIELD_CUBIC_FEET_PER_YARD;
    const netCubicM = netCubicFt * CUBIC_FEET_TO_CUBIC_METERS;

    // While any input is unusable no line item is priced (lump sums like
    // delivery would otherwise still show up as a total).
    const valid = !hasErrors && netCubicFt > 0;

    // 3. Waste-Adjusted Volume
    const wasteFactor = 1 + (st.wastePercent / 100);
    const orderCubicYds = netCubicYds * wasteFactor;
    const orderCubicM = netCubicM * wasteFactor;
    const orderCubicFt = netCubicFt * wasteFactor;
    const wasteCubicYds = orderCubicYds - netCubicYds;
    // orderCubicYds is what the slab needs with waste and what every cost is
    // based on. The plant sells rounded amounts, so the order is a bit more.
    const ship = Rules.delivery(orderCubicYds, {
      fee: st.deliveryFee,
      perLoad: st.deliveryPerLoad,
      capacityYd: st.deliveryPerLoad ? st.truckCapacityYd : 0,
      shortFee: st.shortLoadFee,
      minYd: st.plantMinYd
    });
    const wasteCubicM = orderCubicM - netCubicM;

    // 4. Weight
    const weightLbs = orderCubicFt * DENSITY_CONCRETE_LBS_PER_CUFT;
    const weightKg = orderCubicM * DENSITY_CONCRETE_KG_PER_CUM;

    // 5. Bag Quantities
    const bagYieldCuFt = BAG_YIELDS[st.bagSize] || 0.60;
    const totalBags = ceilCount(orderCubicFt / bagYieldCuFt);

    // ================= LINE-ITEM COSTS =================
    const items = [];
    const detail = {};

    // Concrete Material Cost
    let concreteCost = 0;
    let concreteUnitRate = 0;
    let concreteQty = 0;
    let concreteUnit = '';
    if (st.materialType === 'readymix') {
      if (isImp) {
        concreteCost = orderCubicYds * st.readyMixPricePerYard;
        concreteUnitRate = st.readyMixPricePerYard;
        concreteQty = orderCubicYds;
        concreteUnit = 'yd³';
        items.push({
          category: 'material',
          name: `Ready-Mix Concrete (${orderCubicYds.toFixed(2)} yd³ @ $${st.readyMixPricePerYard.toFixed(2)}/yd³)`,
          cost: concreteCost,
          qty: concreteQty,
          unit: concreteUnit,
          rate: concreteUnitRate
        });
      } else {
        concreteCost = orderCubicYds * st.readyMixPricePerYard;
        concreteUnitRate = st.readyMixPricePerM3;
        concreteQty = orderCubicM;
        concreteUnit = 'm³';
        items.push({
          category: 'material',
          name: `Ready-Mix Concrete (${orderCubicM.toFixed(2)} m³ @ $${st.readyMixPricePerM3.toFixed(2)}/m³)`,
          cost: concreteCost,
          qty: concreteQty,
          unit: concreteUnit,
          rate: concreteUnitRate
        });
      }
    } else {
      concreteCost = totalBags * st.bagPrice;
      concreteUnitRate = st.bagPrice;
      concreteQty = totalBags;
      concreteUnit = 'bags';
      items.push({
        category: 'material',
        name: `Bagged Concrete (${totalBags} bags of ${st.bagSize}lb @ $${st.bagPrice.toFixed(2)}/bag)`,
        cost: concreteCost,
        qty: concreteQty,
        unit: concreteUnit,
        rate: concreteUnitRate
      });
    }
    detail.concrete = {
      materialType: st.materialType,
      orderCubicYds: orderCubicYds,
      orderCubicM: orderCubicM,
      unitRate: concreteUnitRate,
      qty: concreteQty,
      unit: concreteUnit,
      cost: concreteCost,
      bagSize: st.bagSize,
      bagYieldCuFt: bagYieldCuFt,
      totalBags: totalBags,
      bagPrice: st.bagPrice
    };

    // Site Prep: Excavation / Grading
    let excavationCost = 0;
    let gravelCost = 0;
    let gravelYards = 0;
    let gravelVolCuFt = 0;
    const gravelCompactionFactor = sd('gravelCompaction', 1.15);
    if (st.enableSitePrep) {
      excavationCost = areaSqFt * st.excavationCostPerSqFt;
      items.push({
        category: 'base',
        name: `Site Excavation & Grading (${areaSqFt.toFixed(0)} sq ft)`,
        cost: excavationCost,
        qty: areaSqFt,
        unit: 'sq ft',
        rate: st.excavationCostPerSqFt
      });

      // Gravel Base
      if (st.gravelDepthInches > 0) {
        gravelVolCuFt = areaSqFt * (st.gravelDepthInches * INCHES_TO_FEET);
        gravelYards = (gravelVolCuFt / 27) * gravelCompactionFactor; // extra loose stone for compaction
        gravelCost = gravelYards * st.gravelPricePerYard;
        items.push({
          category: 'base',
          name: isImp
            ? `Compacted Gravel Sub-Base (${trim(st.gravelDepthInches, 2)}" depth, ${gravelYards.toFixed(1)} yd³)`
            : `Compacted Gravel Sub-Base (${(st.gravelDepthInches * 2.54).toFixed(1)} cm depth, ${(gravelYards * 27 * CUBIC_FEET_TO_CUBIC_METERS).toFixed(1)} m³)`,
          cost: gravelCost,
          qty: gravelYards,
          unit: 'yd³',
          rate: st.gravelPricePerYard
        });
      }
    }
    detail.excavation = {
      enabled: st.enableSitePrep,
      areaSqFt: areaSqFt,
      rate: st.excavationCostPerSqFt,
      cost: excavationCost
    };
    detail.gravel = {
      enabled: st.enableSitePrep && st.gravelDepthInches > 0,
      areaSqFt: areaSqFt,
      depthInches: st.gravelDepthInches,
      rawVolCuFt: gravelVolCuFt,
      compactionFactor: gravelCompactionFactor,
      gravelYards: gravelYards,
      rate: st.gravelPricePerYard,
      cost: gravelCost
    };

    // Formwork
    let formCost = 0;
    if (st.enableForms) {
      formCost = perimeterFt * st.formCostPerLinearFt;
      items.push({
        category: 'forms',
        name: `Lumber Formwork & Staking (${perimeterFt.toFixed(0)} lin ft)`,
        cost: formCost,
        qty: perimeterFt,
        unit: 'lin ft',
        rate: st.formCostPerLinearFt
      });
    }
    detail.forms = {
      enabled: st.enableForms,
      perimeterFt: perimeterFt,
      rate: st.formCostPerLinearFt,
      cost: formCost
    };

    // Vapor Barrier
    let vaporCost = 0;
    if (st.enableVaporBarrier) {
      vaporCost = areaSqFt * st.vaporBarrierCostPerSqFt;
      items.push({
        category: 'base',
        name: `Vapor Barrier (10-15 mil Under-Slab Poly Sheet)`,
        cost: vaporCost,
        qty: areaSqFt,
        unit: 'sq ft',
        rate: st.vaporBarrierCostPerSqFt
      });
    }
    detail.vaporBarrier = {
      enabled: st.enableVaporBarrier,
      areaSqFt: areaSqFt,
      rate: st.vaporBarrierCostPerSqFt,
      cost: vaporCost
    };

    // Demolition / Existing Concrete Removal
    let demoCost = 0;
    if (st.enableDemoRemoval) {
      demoCost = areaSqFt * st.demoCostPerSqFt;
      items.push({
        category: 'other',
        name: `Existing Slab Demolition & Disposal`,
        cost: demoCost,
        qty: areaSqFt,
        unit: 'sq ft',
        rate: st.demoCostPerSqFt
      });
    }
    detail.demolition = {
      enabled: st.enableDemoRemoval,
      areaSqFt: areaSqFt,
      rate: st.demoCostPerSqFt,
      cost: demoCost
    };

    // Reinforcement
    let reinforceCost = 0;
    let reinforceLabel = 'None (Plain concrete)';
    let reinforceBasis = null;
    if (st.reinforcementType === 'mesh') {
      reinforceCost = areaSqFt * st.meshCostPerSqFt;
      reinforceLabel = 'Welded Wire Mesh (6x6 W1.4/W2.9 sheets + chairs)';
      reinforceBasis = { qty: areaSqFt, unit: 'sq ft', rate: st.meshCostPerSqFt };
      items.push({ category: 'reinforce', name: reinforceLabel, cost: reinforceCost, qty: areaSqFt, unit: 'sq ft', rate: st.meshCostPerSqFt });
    } else if (st.reinforcementType === 'rebar') {
      const spacingIn = st.rebarSpacingIn > 0 ? st.rebarSpacingIn : REBAR_BASE_SPACING_IN;
      const rebarRate = st.rebarCostPerSqFt * REBAR_BASE_SPACING_IN / spacingIn;
      reinforceCost = areaSqFt * rebarRate;
      reinforceLabel = `#4 (1/2") Steel Rebar Grid @ ${spacingIn} in o.c. & Support Chairs`;
      reinforceBasis = { qty: areaSqFt, unit: 'sq ft', rate: rebarRate };
      items.push({ category: 'reinforce', name: reinforceLabel, cost: reinforceCost, qty: areaSqFt, unit: 'sq ft', rate: rebarRate });
    } else if (st.reinforcementType === 'custom') {
      reinforceCost = st.customReinforceCost;
      reinforceLabel = 'Custom Reinforcement Specification';
      reinforceBasis = { qty: 1, unit: 'lump sum', rate: st.customReinforceCost };
      items.push({ category: 'reinforce', name: reinforceLabel, cost: reinforceCost, qty: 1, unit: 'lump sum', rate: st.customReinforceCost });
    }
    detail.reinforcement = {
      type: st.reinforcementType,
      label: reinforceLabel,
      basis: reinforceBasis,
      cost: reinforceCost
    };

    // Finish. Basic floating belongs to the labor line; this is the texture
    // or decorative work on top of it.
    const FINISHES = {
      broom: ['Broom Texture Add-On (Standard Non-Slip)', FINISH_RATES.broom],
      trowel: ['Smooth Hard Trowel Finish (Interior/Garage)', FINISH_RATES.trowel],
      exposed: ['Exposed Aggregate Decorative Finish', FINISH_RATES.exposed],
      stamped: ['Stamped Concrete Pattern & Color Release', FINISH_RATES.stamped],
      custom: ['Custom Concrete Surface Finish', st.finishCostPerSqFt]
    };
    const finish = FINISHES[st.finishType];
    const finishLabel = finish ? finish[0] : 'Basic Float Only';
    const finishRate = finish ? finish[1] : 0;
    const finishValue = areaSqFt * finishRate;
    const finishInLabor = !!finish && st.finishInLabor;
    const finishCost = finishInLabor ? 0 : finishValue;
    if (finish) {
      items.push(finishInLabor
        ? { category: 'other', name: `${finishLabel.split(' (')[0]} (included in your labor price)`, cost: 0, qty: null, unit: null, rate: null }
        : { category: 'other', name: finishLabel, cost: finishCost, qty: areaSqFt, unit: 'sq ft', rate: finishRate });
    }
    detail.finishing = {
      type: st.finishType,
      label: finishLabel,
      areaSqFt: areaSqFt,
      rate: finishRate,
      value: finishValue, // what the finish is worth, even when labor covers it
      includedInLabor: finishInLabor,
      cost: finishCost
    };

    // Labor
    let laborCost = 0;
    let laborLabel = '';
    if (st.laborMode === 'sqft') {
      laborCost = areaSqFt * st.laborRatePerSqFt;
      laborLabel = `Placing & Basic Finishing Labor ($${st.laborRatePerSqFt.toFixed(2)}/sq ft)`;
      items.push({ category: 'labor', name: laborLabel, cost: laborCost, qty: areaSqFt, unit: 'sq ft', rate: st.laborRatePerSqFt });
    } else if (st.laborMode === 'hourly') {
      laborCost = st.laborHourlyRate * st.laborEstimatedHours;
      laborLabel = `Crew Labor (${st.laborEstimatedHours} hrs @ $${st.laborHourlyRate.toFixed(2)}/hr)`;
      items.push({ category: 'labor', name: laborLabel, cost: laborCost, qty: st.laborEstimatedHours, unit: 'hrs', rate: st.laborHourlyRate });
    } else if (st.laborMode === 'flat') {
      laborCost = st.laborFlatCost;
      laborLabel = `Contractor Flat Labor Estimate`;
      items.push({ category: 'labor', name: laborLabel, cost: laborCost, qty: 1, unit: 'lump sum', rate: st.laborFlatCost });
    } else if (st.laborMode === 'diy') {
      // No cost, but still list it so the BOQ table doesn't silently drop
      // the labor line the user explicitly selected.
      laborLabel = `DIY / Self-Performed Labor (no contractor cost)`;
      items.push({
        category: 'labor',
        name: laborLabel,
        cost: 0,
        qty: null,
        unit: null,
        rate: null
      });
    }
    detail.labor = {
      mode: st.laborMode,
      label: laborLabel,
      areaSqFt: areaSqFt,
      ratePerSqFt: st.laborRatePerSqFt,
      hourlyRate: st.laborHourlyRate,
      hours: st.laborEstimatedHours,
      flatCost: st.laborFlatCost,
      cost: laborCost
    };

    // Delivery & Equipment
    // The truck delivery / short-load fee only applies to ready-mix.
    const deliveryOn = st.enableDeliveryFee && st.materialType === 'readymix';
    const deliveryCost = deliveryOn ? ship.fee : 0;
    const shortLoadCost = deliveryOn ? ship.shortFee : 0;
    if (deliveryCost > 0) {
      items.push(st.deliveryPerLoad
        ? { category: 'other', name: `Ready-Mix Truck Delivery (${ship.loads} ${ship.loads === 1 ? 'load' : 'loads'} @ $${st.deliveryFee.toFixed(2)})`, cost: deliveryCost, qty: ship.loads, unit: ship.loads === 1 ? 'load' : 'loads', rate: st.deliveryFee }
        : { category: 'other', name: `Ready-Mix Truck Delivery / Short-Load Fee`, cost: deliveryCost, qty: 1, unit: 'lump sum', rate: deliveryCost });
    }
    if (shortLoadCost > 0) {
      items.push({ category: 'other', name: `Short-Load Fee (order under ${trim(st.plantMinYd, 2)} yd³)`, cost: shortLoadCost, qty: 1, unit: 'lump sum', rate: shortLoadCost });
    }
    detail.delivery = {
      enabled: deliveryCost + shortLoadCost > 0,
      perLoad: st.deliveryPerLoad,
      rate: st.deliveryFee,
      loads: ship.loads,
      capacityYd: st.deliveryPerLoad ? st.truckCapacityYd : sd('truckCapacityYd', [8, 10])[0],
      shortLoadCost: shortLoadCost,
      cost: deliveryCost + shortLoadCost
    };

    let pumpCost = 0;
    if (st.enablePumpRental && st.pumpCost > 0) {
      pumpCost = st.pumpCost;
      items.push({ category: 'other', name: `Concrete Pump Truck Rental (Line/Boom)`, cost: pumpCost, qty: 1, unit: 'lump sum', rate: pumpCost });
    }
    detail.pump = { enabled: st.enablePumpRental && st.pumpCost > 0, cost: pumpCost };

    let equipCost = 0;
    if (st.enableEquipmentRental && st.equipmentRentalCost > 0) {
      equipCost = st.equipmentRentalCost;
      items.push({ category: 'other', name: `Vibrator, Power Trowel & Buggy Rental`, cost: equipCost, qty: 1, unit: 'lump sum', rate: equipCost });
    }
    detail.equipment = { enabled: st.enableEquipmentRental && st.equipmentRentalCost > 0, cost: equipCost };

    if (!valid) items.length = 0;

    // SUBTOTAL DIRECT COSTS
    const directSubtotal = items.reduce((sum, it) => sum + it.cost, 0);

    // Category subtotals (identical grouping/logic to updateCostDistributionBar,
    // computed once here so both the cost bar and the PDF read the same numbers).
    const categoryTotals = { material: 0, labor: 0, base: 0, reinforce: 0, forms: 0, other: 0 };
    items.forEach(it => {
      if (categoryTotals[it.category] !== undefined) {
        categoryTotals[it.category] += it.cost;
      } else {
        categoryTotals.other += it.cost;
      }
    });

    // Markup & Contingency
    // NOTE ON ORDER OF OPERATIONS (documented per the audit requirement):
    // markup is applied to the direct-cost subtotal only; contingency is
    // then applied to (direct subtotal + markup), i.e. contingency is
    // calculated AFTER markup, on the marked-up base. This is the
    // calculator's actual, pre-existing behavior -- unchanged by this
    // refactor -- and the PDF's markup/contingency section documents it
    // exactly this way rather than assuming either order.
    const markupCost = directSubtotal * (st.markupPercent / 100);
    const contingencyCost = (directSubtotal + markupCost) * (st.contingencyPercent / 100);
    const totalEstimatedCost = directSubtotal + markupCost + contingencyCost;

    const costPerSqFt = areaSqFt > 0 ? (totalEstimatedCost / areaSqFt) : 0;
    const costPerSqM = areaSqM > 0 ? (totalEstimatedCost / areaSqM) : 0;

    return {
      meta: {
        generatedAt: new Date(),
        unitSystem: st.unitSystem,
        presetKey: activePresetKey,
        presetName: activePresetName,
        // Set by assets/js/calculator-tools.js when a region is picked.
        region: window.SlabCalculatorRegion || null
      },
      inputsSnapshot: JSON.parse(JSON.stringify(st)),
      isImperial: isImp,
      valid: valid,
      issues: issues,
      dimensions: {
        // As shown on screen (ft/in or m/cm) ...
        length: size.length,
        width: size.width,
        thickness: size.thickness,
        // ... and exact, for anything that draws or compares.
        lengthFt: st.lengthFt,
        widthFt: st.widthFt,
        thicknessIn: st.thicknessIn,
        quantity: st.quantity,
        wastePercent: st.wastePercent,
        areaSqFt: areaSqFt,
        areaSqM: areaSqM,
        perimeterFt: perimeterFt,
        perimeterM: perimeterM,
        thicknessFt: thicknessFt,
        thicknessM: thicknessM,
        netCubicFt: netCubicFt,
        netCubicYds: netCubicYds,
        netCubicM: netCubicM,
        wasteFactor: wasteFactor,
        orderCubicYds: orderCubicYds,
        orderCubicM: orderCubicM,
        orderCubicFt: orderCubicFt,
        suggestedOrderYds: ship.orderYd,
        suggestedOrderM: ship.orderYd * 27 * CUBIC_FEET_TO_CUBIC_METERS,
        wasteCubicYds: wasteCubicYds,
        wasteCubicM: wasteCubicM,
        weightLbs: weightLbs,
        weightKg: weightKg
      },
      detail: detail,
      items: items,
      categoryTotals: categoryTotals,
      costs: {
        directSubtotal: directSubtotal,
        markupPercent: st.markupPercent,
        markupCost: markupCost,
        contingencyPercent: st.contingencyPercent,
        contingencyCost: contingencyCost,
        totalEstimatedCost: totalEstimatedCost
      },
      unitCosts: {
        costPerSqFt: costPerSqFt,
        costPerSqM: costPerSqM
      },
      bags: {
        bagYieldCuFt: bagYieldCuFt,
        totalBags: totalBags,
        bagSize: st.bagSize,
        bagPrice: st.bagPrice
      }
    };
  }

  /**
   * Paints the on-screen dashboard/BOQ table/cost bar from an already-
   * computed result object. Pulls every figure from `result` -- it never
   * re-derives a number from `state` itself, so this and the PDF generator
   * are guaranteed to display the same values for the same result.
   */
  function updateDOM(result) {
    const d = result.dimensions;
    const c = result.costs;
    const u = result.unitCosts;
    const isImp = result.isImperial;

    // Without a usable slab every figure is a dash, so no two of them can
    // contradict each other.
    const show = (el, text) => { if (el) el.textContent = result.valid ? text : '–'; };
    show(dom.outTotalCost, `$${formatNumber(c.totalEstimatedCost, 2)}`);
    show(dom.outCostPerSqFt, `$${formatNumber(u.costPerSqFt, 2)}`);
    show(dom.outCostPerSqM, `$${formatNumber(u.costPerSqM, 2)}`);
    showIssues(result);

    show(dom.outNetCubicYards, `Net: ${d.netCubicYds.toFixed(2)} yd³`);
    show(dom.outWasteCubicYards, `${d.orderCubicYds.toFixed(2)} yd³`);
    show(dom.outOrderYards, `Suggested order: ${d.suggestedOrderYds.toFixed(2)} yd³`);
    show(dom.outNetCubicMeters, `Concrete with waste: ${d.orderCubicM.toFixed(2)} m³`);
    show(dom.outTotalBags, `${result.bags.totalBags} bags`);
    if (dom.outBagNote) dom.outBagNote.textContent = `${result.bags.bagSize}-lb pre-mix bags`;
    show(dom.outAreaSqFt, `${d.areaSqFt.toFixed(0)} sq ft (${d.areaSqM.toFixed(1)} m²)`);
    show(dom.outPerimeterFt, `Perimeter: ${d.perimeterFt.toFixed(0)} ft`);
    show(dom.outTotalWeight, isImp ? `${formatNumber(d.weightLbs, 0)} lbs` : `${formatNumber(d.weightKg, 0)} kg`);

    showDeliveryNotes(result);

    // Render BOQ Table
    if (dom.boqTableBody) {
      let html = '';
      result.items.forEach(it => {
        html += `
          <tr>
            <td>${it.name}</td>
            <td style="text-align: right; font-weight: 600;">$${formatNumber(it.cost, 2)}</td>
          </tr>
        `;
      });

      if (result.valid && c.markupPercent > 0) {
        html += `
          <tr>
            <td>Contractor Overhead &amp; Markup (${c.markupPercent}%)</td>
            <td style="text-align: right; font-weight: 600;">$${formatNumber(c.markupCost, 2)}</td>
          </tr>
        `;
      }

      if (result.valid && c.contingencyPercent > 0) {
        html += `
          <tr>
            <td>Project Contingency Buffer (${c.contingencyPercent}%)</td>
            <td style="text-align: right; font-weight: 600;">$${formatNumber(c.contingencyCost, 2)}</td>
          </tr>
        `;
      }

      html += `
        <tr class="total-row">
          <td><strong>Estimated Total Project Cost</strong></td>
          <td style="text-align: right; color: var(--primary-700);"><strong>${result.valid ? '$' + formatNumber(c.totalEstimatedCost, 2) : '–'}</strong></td>
        </tr>
      `;
      dom.boqTableBody.innerHTML = html;
    }

    // Update Cost Bar Visualizer
    updateCostDistributionBar(result.items, c.totalEstimatedCost);
  }

  // Truckloads under the delivery fee, and what the concrete price is based on.
  function showDeliveryNotes(result) {
    const d = result.dimensions;
    const del = result.detail.delivery;
    const readyMix = result.valid && result.detail.concrete.materialType === 'readymix';
    if (dom.truckNote) {
      dom.truckNote.hidden = !readyMix;
      dom.truckNote.textContent = !readyMix ? '' :
        `This order is about ${del.loads} ${del.loads === 1 ? 'truckload' : 'truckloads'} (${d.suggestedOrderYds.toFixed(2)} yd³, ${trim(del.capacityYd, 2)} yd³ per truck). ` +
        (!result.inputsSnapshot.enableDeliveryFee ? '' : del.perLoad ? 'The fee is charged for each load.' : 'The fee is counted once for the whole project.');
    }
    if (dom.outPricingNote) {
      const more = (d.suggestedOrderYds - d.orderCubicYds) * result.inputsSnapshot.readyMixPricePerYard;
      dom.outPricingNote.hidden = !readyMix;
      dom.outPricingNote.textContent = !readyMix ? '' :
        `Concrete is priced on the exact volume with waste (${d.orderCubicYds.toFixed(2)} yd³). Plants sell in steps of about ${sd('orderStepYd', 0.25)} yd³` +
        (more >= 0.5 ? `, so a ${d.suggestedOrderYds.toFixed(2)} yd³ order would add about $${formatNumber(more, 0)}.` : ', which this volume already matches.');
    }
  }

  // Marks each field that has a problem and repeats the first error above the
  // inputs and beside the total.
  let marked = [];

  function showIssues(result) {
    const errors = result.issues.filter(it => !it.warning);
    const fields = result.issues.map(it => it.el);
    marked.forEach(el => { if (fields.indexOf(el) === -1) Check.mark(el, ''); });
    result.issues.forEach(it => Check.mark(it.el, it.message, it.warning));
    marked = fields;

    const text = result.valid ? '' : errorSummary(errors);
    [dom.validationMsg, dom.invalidNote].forEach(el => {
      if (!el) return;
      if (el.textContent !== text) el.textContent = text;
      el.hidden = !text;
    });

    if (dom.thinNote) {
      const d = result.dimensions;
      dom.thinNote.hidden = !(result.valid && result.detail.reinforcement.type === 'rebar' && d.thicknessIn < THIN_REBAR_SLAB_IN - 1e-9);
    }
  }

  function errorSummary(errors) {
    if (!errors.length) return 'Check the slab size to see an estimate.';
    const more = errors.length - 1;
    return errors[0].message + (more ? ` (${more} more ${more === 1 ? 'field needs' : 'fields need'} fixing.)` : '');
  }

  function recalculate() {
    const result = computeEstimate();
    lastResult = result;
    updateDOM(result);
    // Lets calculator-tools.js redraw the blueprint and re-grade the bid
    // from the same result object the dashboard just painted.
    document.dispatchEvent(new CustomEvent('slabcalc:updated', { detail: result }));
  }

  function updateCostDistributionBar(items, total) {
    if (!dom.segMaterial) return;
    if (total <= 0) {
      [dom.segMaterial, dom.segLabor, dom.segBase, dom.segReinforce, dom.segForms, dom.segOther]
        .forEach(seg => { if (seg) seg.style.width = '0%'; });
      return;
    }

    let catTotals = {
      material: 0,
      labor: 0,
      base: 0,
      reinforce: 0,
      forms: 0,
      other: 0
    };

    items.forEach(it => {
      if (catTotals[it.category] !== undefined) {
        catTotals[it.category] += it.cost;
      } else {
        catTotals.other += it.cost;
      }
    });

    const pMat = (catTotals.material / total) * 100;
    const pLab = (catTotals.labor / total) * 100;
    const pBase = (catTotals.base / total) * 100;
    const pReinf = (catTotals.reinforce / total) * 100;
    const pForm = (catTotals.forms / total) * 100;
    const pOther = 100 - (pMat + pLab + pBase + pReinf + pForm);

    dom.segMaterial.style.width = `${pMat.toFixed(1)}%`;
    dom.segLabor.style.width = `${pLab.toFixed(1)}%`;
    dom.segBase.style.width = `${pBase.toFixed(1)}%`;
    dom.segReinforce.style.width = `${pReinf.toFixed(1)}%`;
    dom.segForms.style.width = `${pForm.toFixed(1)}%`;
    dom.segOther.style.width = `${Math.max(0, pOther).toFixed(1)}%`;
  }

  function formatNumber(num, decimals) {
    return num.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function resetCalculator() {
    Object.assign(state, DEFAULTS);
    activePresetKey = null;
    activePresetName = null;
    setActivePreset(null);
    showFoundationNote(false);

    updateUnitLabels();
    syncAllFieldsFromState();
    recalculate();
    showToast('Calculator has been reset to defaults.');
  }

  // Blocks copy/export/PDF while any input in use is not a usable number.
  function ensureValid() {
    const r = lastResult || computeEstimate();
    if (r.valid) return true;
    showToast(errorSummary(r.issues.filter(it => !it.warning)));
    return false;
  }

  function copySummaryToClipboard() {
    if (!ensureValid()) return;
    const total = dom.outTotalCost ? dom.outTotalCost.textContent : '$0';
    const rate = dom.outCostPerSqFt ? dom.outCostPerSqFt.textContent : '$0';
    const yds = dom.outWasteCubicYards ? dom.outWasteCubicYards.textContent : '0';
    const bags = dom.outTotalBags ? dom.outTotalBags.textContent : '0';

    const size = shownSize(state);
    const text = `CONCRETE SLAB ESTIMATE SUMMARY\n` +
      `------------------------------------\n` +
      `Dimensions: ${size.length} x ${size.width} ${state.unitSystem === 'imperial' ? 'ft' : 'm'} @ ${size.thickness} ${state.unitSystem === 'imperial' ? 'in' : 'cm'} thick\n` +
      `Area: ${dom.outAreaSqFt.textContent}\n` +
      `Concrete needed (incl. ${state.wastePercent}% waste): ${yds} (~${bags})\n` +
      `Suggested ready-mix order: ${lastResult.dimensions.suggestedOrderYds.toFixed(2)} yd³\n` +
      `Estimated Total Project Cost: ${total}\n` +
      `Estimated Rate: ${rate}/sq ft\n` +
      `Calculated with Slab Cost Calculator (https://slabcostcalculator.com)`;

    navigator.clipboard.writeText(text).then(() => {
      showToast('Estimate summary copied to clipboard!');
    }).catch(() => {
      showToast('Error copying to clipboard.');
    });
  }

  function exportEstimateFile() {
    if (!ensureValid()) return;
    const size = shownSize(state);
    const data = {
      project: 'Concrete Slab Project Estimate',
      date: new Date().toISOString().split('T')[0],
      inputs: {
        length: size.length,
        width: size.width,
        thickness: size.thickness,
        unitSystem: state.unitSystem,
        wastePercent: state.wastePercent,
        reinforcement: state.reinforcementType,
        finish: state.finishType,
        finishIncludedInLabor: state.finishInLabor,
        deliveryFeePerLoad: state.deliveryPerLoad,
        laborMode: state.laborMode
      },
      results: {
        totalCost: dom.outTotalCost.textContent,
        costPerSqFt: dom.outCostPerSqFt.textContent,
        concreteWithWaste: dom.outWasteCubicYards.textContent,
        suggestedOrder: `${lastResult.dimensions.suggestedOrderYds.toFixed(2)} yd³`,
        truckloads: lastResult.detail.delivery.loads,
        bags: dom.outTotalBags.textContent
      }
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `concrete-slab-estimate-${size.length}x${size.width}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Estimate exported as JSON file!');
  }

  function showToast(msg) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.style.display = 'block';
    setTimeout(() => {
      dom.toast.style.display = 'none';
    }, 3500);
  }

  // Public engine API consumed by assets/js/pdf-report.js. Deliberately
  // minimal: the PDF generator only ever needs the latest structured
  // result (or the ability to compute one fresh, e.g. if it runs before
  // the first recalculate() -- shouldn't happen since recalculate() runs
  // on DOMContentLoaded, but this keeps the contract safe either way).
  window.SlabCalculatorEngine = {
    getLastResult: function () {
      return lastResult;
    },
    computeEstimate: computeEstimate,
    // A result for the same prices and options with some inputs replaced (the
    // quote comparison prices each quote's own scope this way). Nothing on
    // screen or in the calculator changes.
    estimateFor: function (overrides) {
      const saved = Object.assign({}, state);
      Object.assign(state, overrides);
      try {
        return computeEstimate();
      } finally {
        Object.assign(state, saved);
      }
    },
    getReadyMixPerYard: function () {
      return state.readyMixPricePerYard;
    },
    // Sets the exact per-yard price and shows it in the current units.
    setReadyMixPerYard: function (price) {
      state.readyMixPricePerYard = price;
      syncDOMFromState();
    }
  };

  // Initialize on DOM Ready
  document.addEventListener('DOMContentLoaded', () => {
    if (initDOM()) {
      bindEvents();
      updateUnitLabels();
      // Size pages print their own starting size into the inputs
      // (data-start-dims); read it before the first calculation.
      if (dom.root.hasAttribute('data-start-dims')) syncStateFromDOM();
      recalculate();
      // Project pages start on their own preset (data-start-preset="garage").
      const start = dom.root.getAttribute('data-start-preset');
      const startBtn = start ? dom.root.querySelector('.preset-btn[data-preset="' + start + '"]') : null;
      if (startBtn) startBtn.click();
    }
  });

})();
