/* Basalt HTML script, copy module: [data-copy] and [data-copy-text] buttons, and Basalt.copyText. */
(function (B) {
  'use strict';
  var _ = B._;
  var announce = _.announce;

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  /** Copies through a temporary textarea, then puts back the focus and the selection (document or field) it borrowed. */
  function fallbackCopy(text) {
    var active = document.activeElement;
    var sel = getSelection();
    var ranges = [];
    for (var i = 0; i < sel.rangeCount; i++) ranges.push(sel.getRangeAt(i));
    var field = null;
    try { if (active && active.selectionStart != null) field = [active.selectionStart, active.selectionEnd, active.selectionDirection]; } catch (e) { /* not a text field */ }
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;opacity:0';
    var ok = false;
    try {
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    area.remove();
    sel.removeAllRanges();
    ranges.forEach(function (r) { sel.addRange(r); });
    if (active && active.focus && document.contains(active)) active.focus({ preventScroll: true });
    try { if (field) active.setSelectionRange(field[0], field[1], field[2]); } catch (e) { /* ignore */ }
    return ok;
  }

  /* The form with words (DECISIONS 152, X8): data-copy-words="Copied" keeps the button's own words and holds both in one cell, so its width never
     changes. It says the words only after the write succeeded, for `duration-confirm` (as CodeBlock and Terminal), and a refused clipboard leaves it as it was.
     The page's live region says "Copied to clipboard" (or data-copy-status). */
  function wireWords(button) {
    var rest = button.innerHTML;
    var cell = document.createElement('span');
    cell.className = 'copy-words';
    var on = document.createElement('span');
    on.setAttribute('data-on', '');
    on.innerHTML = rest;
    var off = document.createElement('span');
    off.textContent = button.getAttribute('data-copy-words');
    off.setAttribute('aria-hidden', 'true');
    off.inert = true;
    cell.appendChild(on);
    cell.appendChild(off);
    button.textContent = '';
    button.appendChild(cell);
    function show(copied) {
      on.toggleAttribute('data-on', !copied);
      off.toggleAttribute('data-on', copied);
      on.setAttribute('aria-hidden', String(copied)); on.inert = copied;
      off.setAttribute('aria-hidden', String(!copied)); off.inert = !copied;
    }
    show(false);
    button.addEventListener('click', function () {
      var target = button.dataset.copy ? document.querySelector(button.dataset.copy) : null;
      var text = button.dataset.copyText != null ? button.dataset.copyText : (target ? target.textContent : '');
      copyText(text).then(function (ok) {
        if (!ok) return;
        show(true);
        announce(button.getAttribute('data-copy-status') || 'Copied to clipboard');
        clearTimeout(button.__bhTimer);
        button.__bhTimer = setTimeout(function () { show(false); }, %duration-confirm%);
      });
    });
  }

  /* The confirmation ink (DECISIONS 468), as React's done seat: a button's data-confirm is "in" while a copy's check shows, "out" for duration-slow as it
     leaves, then gone; gone at once when a refusal's close takes the check's place, so a close never fades out of blue. The stylesheet paints the seat and
     gives it a colour transition only while the attribute is set. Shared with the terminal's copy. */
  function confirmInk(button, on, fades) {
    clearTimeout(button.__bhConfirm);
    if (on) { button.setAttribute('data-confirm', 'in'); return; }
    if (fades && button.getAttribute('data-confirm') === 'in') {
      button.setAttribute('data-confirm', 'out');
      button.__bhConfirm = setTimeout(function () { button.removeAttribute('data-confirm'); }, %duration-slow%);
    } else button.removeAttribute('data-confirm');
  }

  /* The glyph form's seat (DECISIONS 468): the button's first glyph (an svg, or a span the glyph module has not drawn), the check and the close stand in one
     cell and crossfade over duration-fast, as React's done seat does without its morph engine. Drawn once; one shows at a time, by data-off. */
  function seatOf(button) {
    var glyph = button.querySelector('svg, span[data-glyph]');
    if (!glyph) return null;
    var seat = document.createElement('span');
    seat.className = 'copy-seat';
    seat.setAttribute('aria-hidden', 'true');
    glyph.replaceWith(seat);
    seat.appendChild(glyph);
    seat.insertAdjacentHTML('beforeend', '%glyph-svg:check%%glyph-svg:close%');
    return seat;
  }
  function showSeat(seat, at) {
    if (seat) Array.prototype.forEach.call(seat.children, function (g, i) { g.toggleAttribute('data-off', i !== at); });
  }

  function wireCopy() {
    document.querySelectorAll('[data-copy], [data-copy-text]').forEach(function (button) {
      if (button.__bh) return;
      button.__bh = true;
      if (button.hasAttribute('data-copy-words')) { wireWords(button); return; }
      // The resting name is read once, here, so a second press during the feedback can never mistake "Copied" for it.
      var restLabel = button.getAttribute('aria-label');
      var iconOnly = button.hasAttribute('data-icon-only');
      // A copy with a glyph and words keeps its words and changes its glyph (DECISIONS 336, Q5); the icon alone also changes its name.
      var seat = seatOf(button);
      showSeat(seat, 0);
      button.addEventListener('click', function () {
        var target = button.dataset.copy ? document.querySelector(button.dataset.copy) : null;
        var text = button.dataset.copyText != null ? button.dataset.copyText : (target ? target.textContent : '');
        copyText(text).then(function (ok) {
          showSeat(seat, ok ? 1 : 2);
          confirmInk(button, ok && !!seat, false);
          if (iconOnly) button.setAttribute('aria-label', ok ? 'Copied' : 'Copy failed');
          announce(iconOnly ? (ok ? 'Copied to clipboard' : 'Copy failed') : (ok ? 'Copied' : 'Copy failed'));
          clearTimeout(button.__bhTimer);
          button.__bhTimer = setTimeout(function () {
            showSeat(seat, 0);
            confirmInk(button, false, true);
            if (iconOnly) { if (restLabel == null) button.removeAttribute('aria-label'); else button.setAttribute('aria-label', restLabel); }
          }, %duration-confirm%);
        });
      });
    });
  }

  B.copyText = copyText;
  _.confirmInk = confirmInk;
  _.step(70, 'wireCopy', wireCopy);
})(window.Basalt);
