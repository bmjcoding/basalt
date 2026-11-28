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
     language's formatter puts them, all of them or none (the same rule as React's NumberField). Spaces of every width stand for one another, and the
     language's own digits (Arabic-Indic, Devanagari, fullwidth) are read as the digits they are. */
  var kept = {};
  var SPACES = [' ', '\u00a0', '\u202f', '\u2009'], APOS = ["'", '\u2019'];
  function seps(lang) {
    if (kept[lang]) return kept[lang];
    var parts = new Intl.NumberFormat(lang, { useGrouping: true, maximumFractionDigits: 1 }).formatToParts(1234567890123.5);
    var pick = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p && p.value; };
    var dec = pick('decimal') || '.', g = pick('group');
    var sizes = parts.filter(function (x) { return x.type === 'integer'; }).map(function (x) { return x.value.length; });
    var group = g == null ? [] : SPACES.indexOf(g) > -1 ? SPACES : APOS.indexOf(g) > -1 ? APOS : [g];
    var decs = [dec];
    if (dec !== '.' && group.indexOf('.') < 0) decs.push('.');
    // The language's digits, 0 to 9, as its formatter writes them (what a step writes back), and the fullwidth ones a keyboard may send.
    var digits = {}, own = Array.from(new Intl.NumberFormat(lang, { useGrouping: false }).format(9876543210));
    own.forEach(function (c, i) { digits[c] = String(9 - i); });
    for (var i = 0; i < 10; i++) digits[String.fromCharCode(0xff10 + i)] = String(i);
    return (kept[lang] = { decs: decs, group: group, digits: digits, primary: sizes[sizes.length - 1] || 3, secondary: sizes.length > 2 ? sizes[sizes.length - 2] : sizes[sizes.length - 1] || 3 });
  }
  function count(text, marks) { return marks.reduce(function (n, m) { return n + text.split(m).length - 1; }, 0); }
  /** The number the text is, or null. */
  function read(text, lang) {
    // Bidi marks are the formatter's, not the reader's (ar-EG writes −1 with an Arabic letter mark before the sign): they are dropped first.
    var s = seps(lang), t = Array.from(String(text).replace(/[\u061c\u200e\u200f]/g, '').trim(), function (c) { return s.digits[c] || c; }).join('');
    var m = /^([-−+]?)(.*)$/.exec(t), sign = m[1] === '+' ? '' : m[1] ? '-' : '', body = m[2];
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
      // Every digit a number holds is written (1e-21 is 0,000…001, not 0): the shown number is the submitted one.
      var fmt = function (n) { var o = { useGrouping: false, maximumFractionDigits: 100 }; try { return new Intl.NumberFormat(lang, o).format(n); } catch (e) { o.maximumFractionDigits = 20; return new Intl.NumberFormat(lang, o).format(n); } };
      // An authored value is HTML's number syntax ("1.5" on any page): shown as the page's language writes it.
      var shown_ = function (v) { return v === '' || !isFinite(Number(v)) ? v : fmt(Number(v)); };
      // The authored or native value is sent as written until the reader edits it, so no formatting stands between what was given and what is sent.
      var exact = null;
      // The same node becomes a text field: a native number field cannot keep "85 PSI" (it turns it into 85 and says nothing). Its value is read first.
      var native = input.value;
      input.type = 'text';
      input.value = shown_(native);
      exact = native;
      input.setAttribute('role', 'spinbutton');
      ['autocomplete', 'autocorrect', 'autocapitalize'].forEach(function (a) { if (!input.hasAttribute(a)) input.setAttribute(a, 'off'); });
      if (!input.hasAttribute('spellcheck')) input.setAttribute('spellcheck', 'false');
      if (focused) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
      box.insertAdjacentHTML('afterbegin', stepper(-1, '%glyph-svg:minus%', 'Decrease value'));
      box.insertAdjacentHTML('beforeend', stepper(1, '%glyph-svg:plus%', 'Increase value'));
      var down = box.firstElementChild, up = box.lastElementChild;
      var field = input.closest('.field'), err = field && field.querySelector('.error'), wrote = '', owns = false, mine = 0;
      // Any write of aria-invalid that is not the script's own (counted in `mine`) makes the mark the app's.
      new MutationObserver(function (records) { records.forEach(function () { if (mine > 0) mine--; else owns = false; }); }).observe(input, { attributes: true, attributeFilter: ['aria-invalid'] });
      // The name moves to a hidden input beside the field, which carries the number as a plain decimal: each field sends its own entry, in tree order, and
      // one a disabled fieldset leaves out stays out.
      var carrier = null;
      if (input.name) {
        carrier = document.createElement('input');
        carrier.type = 'hidden';
        carrier.name = input.name;
        if (input.hasAttribute('form')) carrier.setAttribute('form', input.getAttribute('form'));
        input.removeAttribute('name');
        input.after(carrier);
        // form.elements[name] is now the carrier: it hands .focus() to the field, and a .value written by a page script sets the field (shown in the
        // page's language, judged again), so the two never disagree.
        var own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        var put = function (v) { own.set.call(carrier, v); };
        carrier.focus = function (o) { input.focus(o); };
        Object.defineProperty(carrier, 'value', { configurable: true, get: function () { return own.get.call(carrier); }, set: function (v) { exact = String(v); input.value = shown_(String(v)); judge(); } });
      }

      // min, max and step are the author's attributes, read live, so a bound changed after init is the bound.
      var attr = function (a) { var v = input.getAttribute(a); return v == null || v.trim() === '' || isNaN(Number(v)) ? null : Number(v); };
      var stepOf = function () { var v = input.getAttribute('step'); return v && v.trim().toLowerCase() === 'any' ? null : attr('step') > 0 ? attr('step') : 1; };
      // HTML's step base, in HTML's number syntax: min, else the authored value, else 0.
      var base = function () { var m = attr('min'); return m != null ? m : attr('value') != null ? attr('value') : 0; };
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
        if (carrier) { put(exact != null && read(input.value, lang) === Number(exact) ? exact : n == null ? input.value : String(n)); carrier.disabled = input.disabled; }
        if (shown) say(Boolean(w));
        sync();
        return w;
      }
      // Only what the script showed is taken away, decided at each write: an author's aria-invalid (a server's verdict) and an author's words, there at
      // init or written since, are left.
      function say(on) {
        shown = on;
        // A mark the app set or words it wrote since the script's own (the slot no longer holds what the script wrote) are the app's: left alone.
        if (owns && err && wrote && err.textContent !== wrote) owns = false;
        if (on && input.getAttribute('aria-invalid') !== 'true') { mine++; input.setAttribute('aria-invalid', 'true'); owns = true; }
        if (!on && owns) { mine++; input.removeAttribute('aria-invalid'); owns = false; }
        if (!err) return;
        var text = err.textContent;
        if (on && (!text.trim() || text === wrote)) {
          if (!err.id) err.id = 'bh-number-error-' + (++wireNumber.n);
          err.textContent = wrote = input.validationMessage;
          describe(true);
        } else if (!on && wrote && text === wrote) {
          err.textContent = wrote = '';
          describe(false);
        }
      }
      function describe(on) {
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
        exact = null;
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
      input.addEventListener('input', function () { exact = null; judge(); });
      input.addEventListener('blur', function () { if (judge()) say(true); });
      input.addEventListener('invalid', function () { say(true); });
      // What a page reads stays true: valueAsNumber answers the number, and the form sends it as a plain decimal (the carrier).
      Object.defineProperty(input, 'valueAsNumber', { configurable: true, get: function () { var n = read(input.value, lang); return n == null ? NaN : n; }, set: function (v) { exact = isFinite(v) ? String(v) : ''; input.value = isFinite(v) ? fmt(v) : ''; judge(); } });
      // A reset puts the authored value back without an input event. The carrier takes it at once, in the event's own path, so form data read straight after
      // form.reset() is right; the field is shown and judged once the reset has applied. A reset another listener cancels changes nothing.
      if (input.form) input.form.addEventListener('reset', function (e) {
        if (e.defaultPrevented) return;
        var authored = input.getAttribute('value') || '';
        if (carrier) put(authored);
        setTimeout(function () {
          if (e.defaultPrevented) { judge(); return; }
          exact = authored;
          input.value = shown_(authored);
          say(false);
          judge();
        });
      });
      new MutationObserver(judge).observe(input, { attributes: true, attributeFilter: ['min', 'max', 'step', 'disabled', 'readonly'] });
      judge();
    });
  }
  wireNumber.n = 0;

  _.step(70, 'wireNumber', wireNumber);
})(window.Basalt);
