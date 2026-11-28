/* Basalt HTML script, number module: .number-field > input[type=number] becomes a text field that keeps what was typed (micro-details m3, F3),
   with its − and + steppers; the arrow keys step one, Shift or Page Up and Down ten. */
(function (B) {
  'use strict';
  var _ = B._;

  // Steppers are not tab stops (the arrow keys step), as Base UI's are not.
  function stepper(n, icon, label) {
    return '<button type="button" class="btn" tabindex="-1" data-variant="ghost" data-icon-only data-step="' + n + '" aria-label="' + label + '">' + icon + '</button>';
  }

  /* ---- a number in the page's language: an optional sign, digits, one decimal separator at most, and group separators only where the
     language's formatter puts them, all of them or none (the same rule as React's NumberField). Spaces of every width stand for one another. */
  var kept = {};
  var SPACES = [' ', ' ', ' '], APOS = ["'", '’'];
  function seps(lang) {
    if (kept[lang]) return kept[lang];
    var parts = new Intl.NumberFormat(lang, { useGrouping: true, maximumFractionDigits: 1 }).formatToParts(1234567890123.5);
    var pick = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p && p.value; };
    var dec = pick('decimal') || '.', g = pick('group');
    var sizes = parts.filter(function (x) { return x.type === 'integer'; }).map(function (x) { return x.value.length; });
    var group = g == null ? [] : SPACES.indexOf(g) > -1 ? SPACES : APOS.indexOf(g) > -1 ? APOS : [g];
    var decs = [dec];
    if (dec !== '.' && group.indexOf('.') < 0) decs.push('.');
    return (kept[lang] = { decs: decs, group: group, primary: sizes[sizes.length - 1] || 3, secondary: sizes.length > 2 ? sizes[sizes.length - 2] : sizes[sizes.length - 1] || 3 });
  }
  function count(text, marks) { return marks.reduce(function (n, m) { return n + text.split(m).length - 1; }, 0); }
  /** The number the text is, or null. */
  function read(text, lang) {
    var t = String(text).trim(), s = seps(lang), m = /^([-−+]?)(.*)$/.exec(t), sign = m[1] === '+' ? '' : m[1] ? '-' : '', body = m[2];
    if (count(body, s.decs) > 1) return null;
    var at = -1;
    s.decs.forEach(function (d) { var i = body.indexOf(d); if (i > -1) at = i; });
    var whole = at < 0 ? body : body.slice(0, at), frac = at < 0 ? '' : body.slice(at + 1);
    if (!/^\d*$/.test(frac)) return null;
    if (s.group.some(function (g) { return whole.indexOf(g) > -1; })) {
      var chunks = whole.split(new RegExp(s.group.map(function (g) { return g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|')));
      var first = chunks.shift(), last = chunks.pop();
      if (last == null || !/^\d+$/.test(first) || first.length > s.secondary || first.charAt(0) === '0' || last.length !== s.primary || !/^\d+$/.test(last) ||
        chunks.some(function (c) { return !/^\d+$/.test(c) || c.length !== s.secondary; })) return null;
      whole = [first].concat(chunks, [last]).join('');
    }
    if (!/^\d*$/.test(whole) || !(whole + frac)) return null;
    return Number(sign + (whole || '0') + '.' + (frac || '0'));
  }
  // Float error off a stepped or snapped number: rounded to the most decimals among its sources.
  function places(n) { var s = String(n), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  function clean(n, digits) { return Number(n.toFixed(Math.min(20, digits))); }

  function wireNumber() {
    document.querySelectorAll('.number-field').forEach(function (box) {
      var input = box.querySelector('input[type="number"]');
      if (!input || box.__bh) return;
      box.__bh = true;
      var focused = document.activeElement === input;
      var lang = (input.closest('[lang]') || document.documentElement).lang || navigator.language;
      var fmt = function (n) { return new Intl.NumberFormat(lang, { useGrouping: false, maximumFractionDigits: 20 }).format(n); };
      // The same node becomes a text field: a native number field cannot keep "85 PSI" (it turns it into 85 and says nothing).
      input.type = 'text';
      input.setAttribute('role', 'spinbutton');
      ['autocomplete', 'autocorrect', 'autocapitalize'].forEach(function (a) { if (!input.hasAttribute(a)) input.setAttribute(a, 'off'); });
      if (!input.hasAttribute('spellcheck')) input.setAttribute('spellcheck', 'false');
      if (focused) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
      box.insertAdjacentHTML('afterbegin', stepper(-1, '%glyph-svg:minus%', 'Decrease value'));
      box.insertAdjacentHTML('beforeend', stepper(1, '%glyph-svg:plus%', 'Increase value'));
      var down = box.firstElementChild, up = box.lastElementChild;
      var field = input.closest('.field'), err = field && field.querySelector('.error'), ours = err && !err.textContent.trim();
      if (ours && !err.id) err.id = 'bh-number-error-' + (++wireNumber.n);

      // min, max and step are the author's attributes, read live, so a bound changed after init is the bound.
      var attr = function (a) { var v = input.getAttribute(a); return v == null || v.trim() === '' || isNaN(Number(v)) ? null : Number(v); };
      var stepOf = function () { var v = input.getAttribute('step'); return v && v.trim().toLowerCase() === 'any' ? null : attr('step') > 0 ? attr('step') : 1; };
      // HTML's step base: min, else the authored value, else 0.
      var base = function () { var m = attr('min'); if (m != null) return m; var v = read(input.getAttribute('value') || '', lang); return v == null ? 0 : v; };
      var last = read(input.value, lang);

      // The keypad, where the author chose none: Apple's numeric and decimal keypads have no minus key.
      if (!input.hasAttribute('inputmode')) {
        var lo = attr('min'), st = stepOf();
        input.setAttribute('inputmode', lo == null || lo < 0 ? (_.apple ? 'text' : 'decimal') : st != null && st % 1 === 0 && base() % 1 === 0 ? 'numeric' : 'decimal');
      }

      /** The words for the text, or '' when it is a number in range and on the step. */
      function words(n) {
        var t = input.value.trim();
        if (!t) return '';
        if (n == null) return 'Enter a number.';
        var lo = attr('min'), hi = attr('max'), st = stepOf(), b = base();
        if (lo != null && n < lo) return 'Enter ' + fmt(lo) + ' or more.';
        if (hi != null && n > hi) return 'Enter ' + fmt(hi) + ' or less.';
        if (st == null) return '';
        var d = Math.max(places(st), places(b), places(n)), k = clean((n - b) / st, 10);
        if (k % 1 === 0) return '';
        if (st === 1 && b % 1 === 0) return 'Enter a whole number.';
        if (b === 0 || clean(b / st, 10) % 1 === 0) return 'Enter a multiple of ' + fmt(st) + '.';
        var low = clean(b + Math.floor(k) * st, d), high = clean(low + st, d);
        var near = [low, high].filter(function (v) { return (lo == null || v >= lo) && (hi == null || v <= hi); });
        return near.length === 2 ? 'Enter ' + fmt(low) + ' or ' + fmt(high) + '.' : near.length ? 'Enter ' + fmt(near[0]) + '.' : 'Enter a number.';
      }

      // Validity is kept on every input, so checkValidity() is right while the field has focus and Enter is refused; what is seen waits for blur.
      var shown = false;
      function judge() {
        var n = read(input.value, lang), w = words(n);
        input.setCustomValidity(w);
        if (n != null && !w) last = n;
        if (n != null) input.setAttribute('aria-valuenow', String(n)); else input.removeAttribute('aria-valuenow');
        // Only what the script showed is taken away: an author's own aria-invalid (a server's verdict) is left.
        if (shown) say(Boolean(w));
        sync();
        return w;
      }
      function say(on) {
        shown = on;
        if (on) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
        if (!ours) return;
        err.textContent = on ? input.validationMessage : '';
        var ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (id) { return id && id !== err.id; });
        if (on) ids.push(err.id);
        if (ids.length) input.setAttribute('aria-describedby', ids.join(' ')); else input.removeAttribute('aria-describedby');
      }
      // Disabled at the ends, and when the field is; aria-valuemin and aria-valuemax follow the author's attributes.
      function sync() {
        var n = read(input.value, lang), v = n == null ? last : n, lo = attr('min'), hi = attr('max'), off = input.disabled || input.readOnly;
        down.disabled = off || (lo != null && v != null && v <= lo);
        up.disabled = off || (hi != null && v != null && v >= hi);
        ['min', 'max'].forEach(function (a) { var x = attr(a); if (x == null) input.removeAttribute('aria-value' + a); else input.setAttribute('aria-value' + a, String(x)); });
      }
      // n steps (negative is down), from the text's number or the last accepted one, snapped to the step from its base, inside min and max.
      function by(n) {
        if (input.disabled || input.readOnly) return;
        // step="any" has no step to miss: it moves by 1 from where it is.
        var any = stepOf() == null, st = any ? 1 : stepOf(), b = any ? 0 : base(), from = read(input.value, lang), lo = attr('min'), hi = attr('max');
        if (from == null) from = last != null ? last : lo != null ? lo : b;
        var d = Math.max(places(st), places(b), places(from)), k = clean((from - b) / st, 10);
        var to = clean(any ? from + n : b + (n > 0 ? Math.floor(k) + n : Math.ceil(k) + n) * st, d);
        if (lo != null && to < lo) to = lo;
        if (hi != null && to > hi) to = hi;
        input.value = fmt(to);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      // A press does not move focus off the field.
      box.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
      box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) by(Number(b.getAttribute('data-step'))); });
      input.addEventListener('keydown', function (e) {
        var k = e.key;
        if (_.composing(e) || e.altKey || e.ctrlKey || e.metaKey) return; // an input method's key is its own (m3 X1)
        var n = k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : k === 'PageUp' ? 10 : k === 'PageDown' ? -10 : 0;
        if (!n) return;
        e.preventDefault();
        by(e.shiftKey && Math.abs(n) === 1 ? n * 10 : n);
      });
      input.addEventListener('input', judge);
      input.addEventListener('blur', function () { if (judge()) say(true); });
      input.addEventListener('invalid', function () { say(true); });
      // What a page reads stays true: valueAsNumber answers the number, and the form sends it as a plain decimal.
      Object.defineProperty(input, 'valueAsNumber', { configurable: true, get: function () { var n = read(input.value, lang); return n == null ? NaN : n; }, set: function (v) { input.value = isFinite(v) ? fmt(v) : ''; judge(); } });
      if (input.form) input.form.addEventListener('formdata', function (e) { var n = read(input.value, lang); if (input.name && !input.disabled && n != null) e.formData.set(input.name, String(n)); });
      new MutationObserver(judge).observe(input, { attributes: true, attributeFilter: ['min', 'max', 'step', 'disabled', 'readonly'] });
      judge();
    });
  }
  wireNumber.n = 0;

  _.step(70, 'wireNumber', wireNumber);
})(window.Basalt);
