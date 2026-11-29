/* Basalt HTML script, option-chips module: what a native radio cannot do for React's OptionChips (DECISIONS 154, D9b). A chip whose input is aria-disabled="true" is
   an unavailable value: it is reachable (Tab, and the arrow keys land on it, so its words are heard) and never chosen. The script stops a click or Space from
   choosing it, and takes the arrow keys, Home and End in the group: focus moves to the next chip in the order they are drawn, wrapping, and an available chip is
   also chosen (a radio group's rule) while an unavailable one is only focused. It also keeps the state attributes the CSS draws from, so no browser needs :has():
   data-checked, data-unavailable (aria-disabled or disabled) and data-focus (focus-visible) on each chip's label. Source: tools/html-skill/src/modules/option-chips.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;

  function unavailable(input) { return input.getAttribute('aria-disabled') === 'true'; }

  /** The label's state attributes from its input: what the stylesheet draws from where :has() is not there. */
  function sync(chip) {
    var input = chip.querySelector('.option-chip-input');
    if (!input) return;
    chip.toggleAttribute('data-checked', input.checked);
    chip.toggleAttribute('data-unavailable', input.disabled || unavailable(input));
    chip.toggleAttribute('data-focus', input.matches(':focus-visible'));
  }

  var seatOf = function (label) { var seat = document.createElement('span'); seat.className = 'option-chip-label-seat'; seat.setAttribute('aria-hidden', 'true'); seat.textContent = label; return seat; };
  var labelOf = function (chip) { return chip.querySelector('.option-chip-label'); };
  // The chip's own words, once wrapped in their own span (data-live) beside the seats; before that, the whole cell, which holds nothing else yet.
  var wordsOf = function (cell) { return (cell.querySelector(':scope > [data-live]') || cell).textContent.trim(); };
  var made = 0;
  /** A note's words without its separator's ", ": the reason as written. */
  var reasonOf = function (note) { var copy = note.cloneNode(true); copy.querySelectorAll('.dot-sep, .visually-hidden').forEach(function (n) { n.remove(); }); return copy.textContent.trim(); };

  /**
   * Equal widths (data-equal-width, React's equalWidth): each chip's .option-chip-label becomes a cell that holds its own words and every other option's label
   * unseen, so every chip is the widest label's width; then each unavailable chip's note is said on a line under the group, one a reason ("Taken: 8:00 AM, 1:00 PM."),
   * which describes the group. It writes nothing when nothing has changed, so the observer that calls it again (a time taken, a note written) settles.
   */
  function equalize(group) {
    var chips = Array.prototype.slice.call(group.querySelectorAll('.option-chip'));
    var cells = chips.map(labelOf);
    if (cells.some(function (cell) { return !cell; })) return;
    var labels = cells.map(wordsOf);
    cells.forEach(function (cell, at) {
      var others = labels.filter(function (_label, i) { return i !== at; });
      var seats = Array.prototype.slice.call(cell.querySelectorAll(':scope > .option-chip-label-seat'));
      if (seats.length === others.length && seats.every(function (seat, i) { return seat.textContent === others[i]; })) return;
      seats.forEach(function (seat) { seat.remove(); });
      if (!cell.querySelector(':scope > [data-live]')) {
        var live = document.createElement('span');
        live.setAttribute('data-live', '');
        while (cell.firstChild) live.appendChild(cell.firstChild);
        cell.appendChild(live);
      }
      others.forEach(function (label) { cell.appendChild(seatOf(label)); });
    });
    var reasons = [], byReason = {};
    chips.forEach(function (chip, at) {
      var input = chip.querySelector('.option-chip-input');
      var note = chip.querySelector('.option-chip-note');
      if (!input || !note || !(input.disabled || unavailable(input))) return;
      var reason = reasonOf(note);
      if (!reason) return;
      if (!byReason[reason]) { byReason[reason] = []; reasons.push(reason); }
      byReason[reason].push(labels[at]);
    });
    var lines = reasons.map(function (reason) { return reason + ': ' + byReason[reason].join(', ') + '.'; });
    var box = group.querySelector(':scope > .option-chips-reasons');
    var said = box ? Array.prototype.map.call(box.children, function (p) { return p.textContent; }) : [];
    if (said.join('\n') === lines.join('\n') && !!box === lines.length > 0) return;
    if (!box && lines.length) {
      box = document.createElement('div');
      box.className = 'option-chips-reasons';
      box.id = (group.id || 'bh-option-chips-' + (++made)) + '-reasons';
      group.appendChild(box);
    }
    var described = (group.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (id) { return id && (!box || id !== box.id); });
    if (!lines.length) {
      if (box) box.remove();
    } else {
      box.replaceChildren.apply(box, lines.map(function (line) { var p = document.createElement('p'); p.textContent = line; return p; }));
      described.push(box.id);
    }
    if (described.length) group.setAttribute('aria-describedby', described.join(' ')); else group.removeAttribute('aria-describedby');
  }

  // A form's reset checks the radios again without a change event, so the drawn state is read again once the browser has done it (the reset event
  // comes first, the reset after it): two chips drawn chosen came from this attribute going stale, not from the CSS that reads it.
  function init() {
    document.addEventListener('reset', function () { setTimeout(function () { document.querySelectorAll('.option-chip').forEach(sync); }); });
    document.querySelectorAll('.option-chips').forEach(function (group) {
      if (group.__bhChips) return;
      group.__bhChips = true;
      var resync = function () { group.querySelectorAll('.option-chip').forEach(sync); };
      resync();
      // A change in one radio unchecks its siblings without telling them, so the whole group is read again; focus moves one chip at a time.
      group.addEventListener('change', resync);
      group.addEventListener('focusin', function (event) { var c = event.target.closest && event.target.closest('.option-chip'); if (c) sync(c); });
      group.addEventListener('focusout', function (event) { var c = event.target.closest && event.target.closest('.option-chip'); if (c) c.removeAttribute('data-focus'); });
      var inputs = function () { return Array.prototype.slice.call(group.querySelectorAll('.option-chip-input:not(:disabled)')); };
      // A click on an unavailable chip, or Space on it, must not choose it: stop the native change before it happens.
      group.addEventListener('click', function (event) {
        var input = event.target.closest && event.target.closest('.option-chip') && event.target.closest('.option-chip').querySelector('.option-chip-input');
        if (input && unavailable(input)) { event.preventDefault(); event.stopPropagation(); }
      }, true);
      group.addEventListener('keydown', function (event) {
        var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity }[event.key];
        if (step === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
        var all = inputs();
        var at = all.indexOf(event.target);
        if (at < 0) return;
        var rtl = getComputedStyle(group).direction === 'rtl' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
        var to = isFinite(step) ? (at + (rtl ? -step : step) + all.length) % all.length : step < 0 ? 0 : all.length - 1;
        event.preventDefault();
        event.stopPropagation();
        all[to].focus();
        if (!unavailable(all[to])) all[to].click();
      }, true);
      if (group.hasAttribute('data-equal-width')) {
        equalize(group);
        // A page that makes a time taken (aria-disabled and a note) or changes a label later: the seats and the reason line follow, once a frame.
        var queued = false;
        new MutationObserver(function () {
          if (queued) return;
          queued = true;
          requestAnimationFrame(function () { queued = false; equalize(group); });
        }).observe(group, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-disabled', 'disabled'] });
      }
      // From here a click on an unavailable chip is the script's to keep from choosing (above); until then the style sheet does not let one through.
      group.setAttribute('data-ready', '');
    });
  }

  _.step(40, 'option-chips', init);
})(window.Basalt);
