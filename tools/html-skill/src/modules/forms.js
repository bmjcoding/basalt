/* Basalt HTML script, forms module: the file field (React's FileInput), Mod+Enter in a textarea (data-submit-key), Basalt.waitForm and data-autofocus. Source: tools/html-skill/src/modules/forms.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;
  var CLOSE = '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="%glyph:close%"/></svg>';

  /** Bytes in decimal units, en-US, the short unit, one decimal at most: "14.3 kB", "2.5 MB". */
  function size(bytes) {
    var units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];
    var at = 0;
    while (bytes >= 1000 && at < units.length - 1) { bytes /= 1000; at++; }
    try { return new Intl.NumberFormat('en-US', { style: 'unit', unit: units[at], unitDisplay: 'short', maximumFractionDigits: 1 }).format(bytes); }
    catch (e) { return Math.round(bytes * 10) / 10 + ' ' + units[at]; }
  }

  /**
   * Builds a .file-field's box around its native input. What is drawn is only ever a reading of input.files, taken on each change (a pick, a drop, Clear),
   * at once (a page the browser restored) and after the form's reset: the script never writes input.files and handles no drop. Clear empties the input,
   * sends one bubbling change and focuses it. data-choose, data-empty, data-clear and data-files ("{n} files chosen") set the words.
   */
  function wire(box) {
    var input = box.querySelector('input[type="file"]');
    if (!input) return;
    var many = input.multiple;
    var words = {
      choose: box.getAttribute('data-choose') || (many ? 'Choose files' : 'Choose file'),
      empty: box.getAttribute('data-empty') || 'No file chosen',
      clear: box.getAttribute('data-clear') || (many ? 'Clear chosen files' : 'Clear chosen file'),
      files: box.getAttribute('data-files') || '{n} files chosen'
    };
    var face = document.createElement('span');
    face.className = 'file-field-face';
    face.setAttribute('aria-hidden', 'true');
    face.innerHTML = _.icon('Paperclip', { size: 16 }) + '<span class="file-field-line"></span><span class="file-field-choose"></span><span class="file-field-size"></span>';
    var line = face.children[1], choose = face.children[2], weight = face.children[3];
    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'file-field-clear';
    clear.setAttribute('aria-label', words.clear);
    clear.innerHTML = CLOSE;
    box.appendChild(face);
    box.appendChild(clear);
    box.setAttribute('data-ready', '');
    function read() {
      var files = input.files ? Array.prototype.slice.call(input.files) : [];
      line.textContent = !files.length ? words.empty : files.length === 1 ? files[0].name : words.files.replace('{n}', files.length);
      line.toggleAttribute('data-empty', !files.length);
      choose.textContent = words.choose;
      choose.hidden = files.length > 0;
      weight.textContent = files.length === 1 ? size(files[0].size) : '';
      weight.hidden = files.length !== 1;
      clear.hidden = !files.length;
      clear.disabled = input.matches(':disabled');
      box.toggleAttribute('data-chosen', files.length > 0);
      box.removeAttribute('data-drag');
    }
    input.addEventListener('change', read);
    clear.addEventListener('click', function () {
      if (input.disabled) return;
      input.value = '';
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.focus();
    });
    var carries = function (e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; };
    input.addEventListener('dragenter', function (e) { if (carries(e)) box.setAttribute('data-drag', ''); });
    input.addEventListener('dragover', function (e) { if (carries(e)) box.setAttribute('data-drag', ''); });
    input.addEventListener('dragleave', function () { box.removeAttribute('data-drag'); });
    // After a drop the browser sends no dragleave, so this resets the drag look, and only that: the drop is the browser's own (it sets input.files and fires
    // change, which read follows); no file is read here and nothing is prevented.
    input.addEventListener('drop', function () { box.removeAttribute('data-drag'); });
    // A reset event comes before the reset: the input is read once the browser has emptied it.
    if (input.form) input.form.addEventListener('reset', function () { setTimeout(read); });
    // Clear and the look follow the input's real disabled state, whatever sets it (its own attribute or a fieldset round it).
    var follow = function () { clear.disabled = input.matches(':disabled'); };
    var watch = new MutationObserver(follow);
    watch.observe(input, { attributes: true, attributeFilter: ['disabled'] });
    for (var set = input.closest('fieldset'); set; set = set.parentElement && set.parentElement.closest('fieldset')) watch.observe(set, { attributes: true, attributeFilter: ['disabled'] });
    read();
  }

  _.step(90, 'fileFields', function () {
    document.querySelectorAll('.file-field').forEach(function (box) {
      if (box.__bh) return;
      box.__bh = true;
      wire(box);
    });
  });

  /* ---- Mod+Enter in a textarea presses its form's action (m3 F1): <textarea class="input" data-submit-key="mod-enter"> ---- */

  var warnedTwo = false;
  /** Every submitter the form owns: its submit buttons (one outside the form that names it included) and each image button whose form is this one. */
  function submitters(form) {
    var all = Array.prototype.filter.call(form.elements, function (el) { return (el.tagName === 'BUTTON' || el.tagName === 'INPUT') && el.type === 'submit'; });
    return all.concat(Array.prototype.filter.call(document.querySelectorAll('input[type="image"]'), function (el) { return el.form === form; }));
  }
  function modEnter(e) {
    var field = e.currentTarget, form = field.form;
    if (e.defaultPrevented || e.key !== 'Enter' || e.shiftKey || e.altKey || _.composing(e) || !_.isModKey(e)) return;
    if (field.disabled || field.readOnly || !form) return;
    e.preventDefault();
    if (form.hasAttribute('data-waiting')) return;
    var all = submitters(form);
    if (!all.length) { form.requestSubmit(); return; }
    // With several, the one the author marked with the same attribute.
    var named = all.length === 1 ? all : all.filter(function (b) { return b.getAttribute('data-submit-key') === 'mod-enter'; });
    if (named.length !== 1) {
      if (!warnedTwo) { warnedTwo = true; console.warn('Basalt: data-submit-key found more than one submit action in this form; put data-submit-key="mod-enter" on the one it presses'); }
      return;
    }
    var action = named[0];
    if (action.matches(':disabled') || action.getAttribute('aria-disabled') === 'true' || action.getAttribute('aria-busy') === 'true') return;
    action.click();
  }

  /* ---- Basalt.waitForm(form, handler): a submit that waits for its answer (m3 F6). The submit event is the one guard. Each mark on a button has one
     owner: a newer wait takes a button over and keeps the values first saved; a wait gives back, at once and in its delayed ring cleanup, only what it
     still owns. The look is the core's (busy is not disabled: the ring after 300ms, held 400ms). ---- */

  var SHOW_AFTER = 300, MIN_SHOWN = 400;
  function waitForm(form, handler) {
    var waiting = false;
    var onSubmit = function (e) {
      if (waiting) { e.preventDefault(); return; }
      // A submit another listener refused (a page's own validation) runs nothing and starts no wait.
      if (e.defaultPrevented) return;
      var result = handler(e);
      if (!result || typeof result.then !== 'function') return;
      e.preventDefault();
      waiting = true;
      form.setAttribute('data-waiting', '');
      var token = {}, buttons = submitters(form).filter(function (b) { return !b.matches(':disabled') && (b.getAttribute('aria-disabled') !== 'true' || (b.__bhWait && b.__bhWait.owner)); });
      buttons.forEach(function (b) {
        // A bare label is put in a span once, so the ring stands in its place (the core hides a busy button's children under the ring), as Basalt.wait does.
        for (var n = b.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3 && n.nodeValue.trim()) { var span = document.createElement('span'); b.insertBefore(span, n); span.appendChild(n); n = span; }
        }
        var held = b.__bhWait;
        // A button another form's wait still marks keeps the values that wait saved.
        b.__bhWait = { owner: token, ariaDisabled: held ? held.ariaDisabled : b.getAttribute('aria-disabled'), ariaBusy: held ? held.ariaBusy : b.getAttribute('aria-busy'), at: held && held.at };
        b.setAttribute('aria-disabled', 'true');
        b.setAttribute('aria-busy', 'true');
        b.setAttribute('data-busy', '');
      });
      var ours = function (b) { return b.__bhWait && b.__bhWait.owner === token; };
      var show = setTimeout(function () { buttons.forEach(function (b) { if (ours(b) && !b.hasAttribute('data-loading')) { b.setAttribute('data-loading', ''); b.__bhWait.at = performance.now(); } }); }, SHOW_AFTER);
      var put = function (b, name, value) { if (value == null) b.removeAttribute(name); else b.setAttribute(name, value); };
      var settle = function () {
        clearTimeout(show);
        waiting = false;
        form.removeAttribute('data-waiting');
        buttons.forEach(function (b) {
          if (!ours(b)) return;
          var w = b.__bhWait;
          put(b, 'aria-disabled', w.ariaDisabled);
          put(b, 'aria-busy', w.ariaBusy);
          b.removeAttribute('data-busy');
          var clear = function () { if (ours(b)) { b.removeAttribute('data-loading'); b.__bhWait = null; } };
          if (b.hasAttribute('data-loading')) setTimeout(clear, MIN_SHOWN - (performance.now() - (w.at || 0))); else clear();
        });
      };
      return result.then(function (v) { settle(); return v; }, function (err) { settle(); throw err; });
    };
    form.addEventListener('submit', onSubmit);
    return function () { form.removeEventListener('submit', onSubmit); };
  }
  B.waitForm = waitForm;

  _.step(92, 'formKeys', function () {
    document.querySelectorAll('textarea[data-submit-key="mod-enter"]').forEach(function (field) {
      if (field.__bhModEnter) return;
      field.__bhModEnter = true;
      field.addEventListener('keydown', modEnter);
      // The pressed button says its shortcut, where the author has not.
      var form = field.form, all = form ? submitters(form) : [], named = all.length === 1 ? all : all.filter(function (b) { return b.getAttribute('data-submit-key') === 'mod-enter'; });
      if (named.length === 1 && !named[0].hasAttribute('aria-keyshortcuts')) named[0].setAttribute('aria-keyshortcuts', _.apple ? 'Meta+Enter' : 'Control+Enter');
    });
    // Focus on load (m3 L6): one field, on a fine pointer that can hover, with no fragment in the address and nothing focused yet. Never autofocus.
    var auto = document.querySelector('[data-autofocus]');
    if (auto && matchMedia('(hover: hover) and (pointer: fine)').matches && !location.hash && (!document.activeElement || document.activeElement === document.body) && !auto.matches(':disabled')) auto.focus({ preventScroll: true });
  });
})(window.Basalt);
