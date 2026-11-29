/* Basalt HTML script, tab-bar module: each label reserves its 600 width (data-label), and the first key hides the glyph's hover circle until the pointer moves
   again (the ring is the cue; React's useKeysMark). A row in More's sheet closes it, as React's does on a navigation, and so does widening past 720. Wired by class. More's sheet is the sheet
   module's, opened by the More cell's data-dialog-open.
   Source: tools/html-skill/src/modules/tab-bar.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;

  _.step(55, 'wireTabBar', function () {
    document.querySelectorAll('.tab-bar').forEach(function (bar) {
      if (bar.__bhTabBar) return;
      bar.__bhTabBar = true;
      bar.querySelectorAll('.tab-bar-label').forEach(function (label) { label.setAttribute('data-label', label.textContent); });
      bar.querySelectorAll('.tab-bar-item[data-dialog-open]').forEach(function (more) {
        var sheet = document.querySelector(more.getAttribute('data-dialog-open'));
        if (!sheet) return;
        sheet.addEventListener('click', function (e) { if (e.target.closest('.nav-item')) sheet.close(); });
        // Widening past 720 closes the sheet, as React's TabBarMore does: the bar and More are gone, so focus goes to the shell's current link (else its brand), never the hidden More.
        var wide = matchMedia('(width >= %bp-md%)');
        wide.addEventListener('change', function () {
          if (!wide.matches || !sheet.open) return;
          // The bar may sit beside the shell rather than in it; a link in the closing sheet is never the target (it goes with the sheet).
          var shell = bar.closest('.app-shell') || document.querySelector('.app-shell');
          var drawn = function (el) { return el && !sheet.contains(el) && el.getClientRects().length > 0 ? el : null; };
          var back = shell && ([].filter.call(shell.querySelectorAll('a[aria-current="page"]'), function (a) { return !a.closest('.tab-bar') && drawn(a); })[0] || drawn(shell.querySelector('.app-brand a')));
          if (back) sheet.__opener = back;
          sheet.close();
        });
      });
      document.addEventListener('keydown', function (e) { if (!/^(Shift|Control|Alt|Meta)$/.test(e.key)) bar.setAttribute('data-keys', ''); }, { capture: true, passive: true });
      var pointer = function () { bar.removeAttribute('data-keys'); };
      document.addEventListener('pointermove', pointer, { capture: true, passive: true });
      document.addEventListener('pointerdown', pointer, { capture: true, passive: true });
    });
  });
})(window.Basalt);
