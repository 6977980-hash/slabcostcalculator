/**
 * SHARED NUMBER-FIELD CHECKS
 * One set of rules for the main calculator, its planning tools and the
 * standalone calculators: what counts as a usable number, the message a
 * visitor sees when it is not, and how the field is marked. Loaded before
 * all of them (see slab_enqueue_assets()).
 *
 * A rule is { label, min, max, int, unit, money, blank }:
 *   label  field name used in the message, e.g. "Length"
 *   int    whole numbers only
 *   unit   text after the limits, e.g. "ft"
 *   money  a price: 0 is allowed, limits are written with a $ sign
 *   blank  value to use when the field is empty; without it, blank is an error
 */
(function () {
  'use strict';

  // Upper limit for any price field. Only there to catch typing slips.
  const MONEY_MAX = 10000000;

  function fmt(n) {
    return n.toLocaleString('en-US', { maximumFractionDigits: 3 });
  }

  /** Number typed in a field, or null when it is blank or not a number. */
  function read(el) {
    const v = el ? parseFloat(el.value) : NaN;
    return Number.isFinite(v) ? v : null;
  }

  /** Message for a value that breaks its rule, or '' when it is fine. */
  function problem(value, rule) {
    const min = rule.min !== undefined ? rule.min : 0;
    const max = rule.max !== undefined ? rule.max : (rule.money ? MONEY_MAX : Infinity);
    if (value === null || !Number.isFinite(value)) {
      if (rule.blank !== undefined) return '';
      return rule.label + ': enter a number' + (min === 0 ? (rule.money ? ', or 0 if there is no cost.' : ', or 0 for none.') : '.');
    }
    // The tolerance lets a converted limit (48 in = 121.92 cm) through.
    const low = value < min - 1e-9 * Math.max(1, Math.abs(min));
    const high = value > max + 1e-9 * Math.max(1, Math.abs(max));
    const unit = rule.unit ? (rule.unit.charAt(0) === '%' || rule.unit.charAt(0) === '°' ? '' : ' ') + rule.unit : '';
    if (rule.int && (low || high || !Number.isInteger(value))) {
      return rule.label + ' must be a whole number from ' + fmt(min) + ' to ' + fmt(max) + '.';
    }
    if (low && min === 0) return rule.label + ' cannot be negative.';
    if (low || high) {
      return rule.label + ' must be between ' + (rule.money ? '$' : '') + fmt(min) + ' and ' + (rule.money ? '$' : '') + fmt(max) + unit + '.';
    }
    return '';
  }

  /** Shows (or clears, with an empty message) the note under one field. */
  function mark(el, message, isWarning) {
    if (!el) return;
    const id = el.id + '-error';
    let note = document.getElementById(id);
    if (!message) {
      if (note) {
        note.remove();
        el.removeAttribute('aria-describedby');
      }
      el.removeAttribute('aria-invalid');
      return;
    }
    if (!note) {
      note = document.createElement('p');
      note.id = id;
      (el.closest('.calc-form-group') || el.parentNode).appendChild(note);
      el.setAttribute('aria-describedby', id);
    }
    note.className = 'calc-field-error' + (isWarning ? ' is-warning' : '');
    if (note.textContent !== message) note.textContent = message;
    if (isWarning) el.removeAttribute('aria-invalid');
    else el.setAttribute('aria-invalid', 'true');
  }

  /**
   * Checks [field, rule] pairs, marks each field and returns the messages.
   * Fields that do not exist on the page are skipped.
   */
  function checkFields(pairs) {
    const messages = [];
    pairs.forEach(([el, rule]) => {
      if (!el) return;
      const message = problem(read(el), rule);
      mark(el, message);
      if (message) messages.push(message);
    });
    return messages;
  }

  window.SlabInput = { MONEY_MAX, read, problem, mark, checkFields };
})();
