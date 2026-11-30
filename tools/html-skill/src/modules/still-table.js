/* Basalt HTML script, still-table module: React's still table (Table with `columns`, decisions 71 and 82 to 84) for a `table[data-fixed]` with a colgroup.
   - A `th[data-sortable]` becomes the sort control: the header's words go in a button that fills the cell, before a 16px seat for the up-down caret and the
     direction arrow, which turns (the seat is there on every sortable header, so no column moves when one arrives). A press asks for the first direction, then the
     reverse, then the table's own order with no column lit (DECISIONS 261); a numeric column (`data-numeric`) asks for descending first, and
     `data-first-sort="descending"` makes any column do so (a time). The direction is `aria-sort` on the th, and none at the third press. The rows are sorted
     from the table's own order (the order they were in when the script ran), so ties keep it and the third press gives it back row for row: by the cell's
     `data-value`, else its words, numbers as numbers in a numeric column, other text in natural order, and a cell that is empty or `data-not-observed` after
     every other row in both directions. The th fires a bubbling, cancelable `sortchange` ({ detail: { index, direction } }, direction null at the third)
     first; a page that sorts its own rows calls preventDefault and the script leaves them alone. A `.explainer` in the th stays out of the button.
   - `data-pinned="1|2|3"` pins the leading columns: where each sticks, the container's scroll-padding (a focused cell is never covered by the pinned columns,
     finished on keyboard focus for a cell half under them: a tap's focus never scrolls, so the press lands where the finger is) and `data-scrolled` on the .table-wrap while it is scrolled, which draws the divider at the pinned edge.
   - A cut cell can be read (DECISIONS 138 and 139): the ellipsis and the row stay; a cell whose text is cut is a focus stop (`data-cut`, `tabindex="0"`), and on hover (after the
     tooltip's 600ms wait) or focus its whole value opens in place over it on a level-3 plate (`.cell-peek`: the rim, shadow-overlay, radius 8). The plate is aria-hidden, meets WCAG
     1.4.13 (Esc dismisses it without moving the pointer or focus, the pointer can move onto it, it stays until hover and focus have both left) and is never past the viewport. A cell
     that is whole is not a stop and opens nothing. React's Table does the same (cell-peek.ts). The plate is the peek module's (`_.peek`). A cell that wraps (`data-wrap` on a td
     or a body row head) is never cut.
   Source: tools/html-skill/src/modules/still-table.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;

  function cellValue(row, index) {
    var cell = row.children[index];
    if (!cell) return null;
    if (cell.hasAttribute('data-not-observed')) return null;
    var v = cell.hasAttribute('data-value') ? cell.getAttribute('data-value') : cell.textContent.trim();
    return v === '' ? null : v;
  }

  // Sorted from the table's own order every time, never from the order on screen: ties keep it, and no direction gives it back. A row is numbered the first
  // time the script sees it (when it wires the table, or when the page has put new rows in), so the own order is the order the rows came in.
  function own(table) {
    var n = table.__bhN || 0;
    Array.prototype.forEach.call(table.tBodies[0] ? table.tBodies[0].rows : [], function (r) { if (r.__bhI == null) r.__bhI = n++; });
    table.__bhN = n;
  }
  function sortRows(table, index, direction, numeric) {
    var body = table.tBodies[0];
    if (!body) return;
    own(table);
    var rows = Array.prototype.filter.call(body.rows, function (r) { return !r.hasAttribute('data-empty'); });
    var empty = Array.prototype.filter.call(body.rows, function (r) { return r.hasAttribute('data-empty'); });
    var sign = direction === 'ascending' ? 1 : -1;
    var collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    var keyed = rows.map(function (row) {
      var v = direction ? cellValue(row, index) : null;
      return { row: row, i: row.__bhI, v: v, n: numeric && v !== null ? parseFloat(String(v).replace(/[^\d.eE+-]/g, '')) : NaN };
    });
    keyed.sort(function (a, b) {
      // Not observed (and empty) sorts after every observed value in both directions; ties keep the table's own order.
      if (a.v === null || b.v === null) return a.v === b.v ? a.i - b.i : a.v === null ? 1 : -1;
      var c = numeric && !isNaN(a.n) && !isNaN(b.n) ? a.n - b.n : collator.compare(a.v, b.v);
      return c ? sign * c : a.i - b.i;
    });
    keyed.forEach(function (k) { body.appendChild(k.row); });
    empty.forEach(function (r) { body.appendChild(r); });
  }

  function wireSort(table) {
    var head = table.tHead && table.tHead.rows[0];
    if (!head) return;
    Array.prototype.forEach.call(head.cells, function (th, index) {
      if (!th.hasAttribute('data-sortable') || th.__bhSort) return;
      th.__bhSort = true;
      if (!th.hasAttribute('scope')) th.setAttribute('scope', 'col');
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'sort';
      var label = document.createElement('span');
      label.className = 'sort-label';
      Array.prototype.slice.call(th.childNodes).forEach(function (n) { if (!(n.classList && n.classList.contains('explainer'))) label.appendChild(n); });
      var seat = document.createElement('span');
      seat.className = 'sort-seat';
      seat.setAttribute('aria-hidden', 'true');
      // One direction arrow, the up drawing, which the stylesheet turns half a turn for descending (DECISIONS 468). Nothing is written on the th: a hidden
      // arrow is pre-turned from the author's `data-first-sort` or, without one, from the column's current `data-numeric`, as the press below reads them.
      seat.innerHTML = _.icon('CaretUpDown') + _.glyph('arrow-up');
      ['sort-caret', 'sort-arrow'].forEach(function (cls, i) { seat.children[i].classList.add(cls); });
      button.appendChild(label);
      button.appendChild(seat);
      th.insertBefore(button, th.firstChild);
      button.addEventListener('click', function () {
        var now = th.getAttribute('aria-sort');
        var first = th.getAttribute('data-first-sort') || (th.hasAttribute('data-numeric') ? 'descending' : 'ascending');
        var next = !now ? first : now === first ? (first === 'ascending' ? 'descending' : 'ascending') : null;
        var asked = th.dispatchEvent(new CustomEvent('sortchange', { bubbles: true, cancelable: true, detail: { index: index, direction: next } }));
        Array.prototype.forEach.call(head.cells, function (other) { other.removeAttribute('aria-sort'); });
        if (next) th.setAttribute('aria-sort', next);
        if (asked) sortRows(table, index, next, th.hasAttribute('data-numeric'));
      });
    });
  }

  function wirePinned(table) {
    var pinned = parseInt(table.getAttribute('data-pinned'), 10);
    var frame = table.closest('.table-wrap');
    var head = table.rows[0];
    if (!(pinned > 0) || !frame || !head) return;
    // Where each pinned column sticks and how far the pinned columns reach, from the widths the colgroup gave them.
    var measure = function () {
      var reach = 0;
      for (var i = 1; i <= pinned; i++) {
        reach += head.children[i - 1].getBoundingClientRect().width;
        table.style.setProperty(i === pinned ? '--_pin-end' : '--_pin-' + i, reach + 'px');
      }
      frame.style.scrollPaddingInlineStart = reach + 'px';
    };
    measure();
    new ResizeObserver(measure).observe(table);
    var mark = function () { frame.toggleAttribute('data-scrolled', Math.abs(frame.scrollLeft) > 0); };
    mark();
    frame.addEventListener('scroll', mark, { passive: true });
    // A header or action focused from the keyboard scrolls clear of the pinned columns, not under them. The scroll-padding does it for a cell that is out of view; a cell
    // only half under the pinned columns counts as in view to the browser, so this finishes the job: it measures the real edge of the last pinned cell
    // and scrolls the container by what is covered (and by what hangs past the far edge, the start winning when the cell is wider than what is left).
    frame.addEventListener('focusin', function (event) {
      if (!event.target.matches(':focus-visible')) return;
      var cell = event.target.closest && event.target.closest('td, th');
      var row = cell && cell.parentElement;
      if (!cell || !row || row.hasAttribute('data-empty') || Array.prototype.indexOf.call(row.children, cell) < pinned) return;
      var edge = row.children[pinned - 1].getBoundingClientRect();
      var box = cell.getBoundingClientRect();
      var dir = getComputedStyle(frame).direction === 'rtl' ? -1 : 1;
      var port = frame.getBoundingClientRect();
      var covered = dir === 1 ? edge.right - box.left : box.right - edge.left;
      var past = dir === 1 ? box.right - (port.left + frame.clientLeft + frame.clientWidth) : port.left + frame.clientLeft - box.left;
      if (covered > 0) frame.scrollLeft -= dir * covered;
      else if (past > 0) frame.scrollLeft += dir * Math.min(past, -covered);
    });
  }


  // ---- a cut cell can be read: React's cell-peek.ts, on the peek module's plate ----
  function wirePeek(table) {
    var FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [role="checkbox"], [role="button"]';
    var COPY = ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing', 'wordSpacing', 'lineHeight', 'color'];
    var frame = 0;
    function box(cell) {
      var only = cell.children.length === 1 && cell.childNodes.length === 1 ? cell.children[0] : null;
      return only && getComputedStyle(only).display === 'block' && getComputedStyle(only).overflowX !== 'visible' ? only : cell;
    }
    // One Range for the table, pointed at each cell in turn: the document adjusts every live Range on every insertion and removal, so a dropped Range per cell made a sort of 1,000 rows several times slower.
    var r = null;
    function isCut(cell) {
      var b = box(cell), cs = getComputedStyle(b);
      if (b.scrollWidth > b.clientWidth) return true;
      r = r || document.createRange();
      r.selectNodeContents(b);
      return r.getBoundingClientRect().width > b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5;
    }
    // The text starts on the pixel the cell's does; the plate wraps at the container's end edge and is never past the viewport.
    function fill(cell, p) {
      var cs = getComputedStyle(cell);
      p.removeAttribute('data-kind');
      p.textContent = cell.textContent.trim();
      COPY.forEach(function (k) { p.style[k] = cs[k]; });
      p.style.paddingInline = 'calc(' + cs.paddingLeft + ' - var(--basalt-size-hairline)) calc(' + cs.paddingRight + ' - var(--basalt-size-hairline))';
      p.style.paddingBlock = '0px';
      var rc = cell.getBoundingClientRect(), f = (cell.closest('.table-wrap') || table).getBoundingClientRect();
      var rtl = cs.direction === 'rtl', view = document.documentElement, g = 'var(--basalt-space-2)';
      var room = 'calc(' + view.clientWidth + 'px - 2 * ' + g + ')';
      p.style.minWidth = 'min(' + rc.width + 'px, ' + room + ')';
      p.style.minHeight = rc.height + 'px';
      p.style.maxWidth = 'min(max(' + rc.width + 'px, ' + (rtl ? rc.right - f.left : f.right - rc.left) + 'px), ' + room + ')';
      p.style.left = '0px';
      p.style.top = '0px';
      var b = p.getBoundingClientRect();
      p.style.left = 'max(' + g + ', min(' + (rtl ? rc.right - b.width : rc.left) + 'px, calc(' + (view.clientWidth - b.width) + 'px - ' + g + ')))';
      p.style.top = 'max(' + g + ', min(' + rc.top + 'px, calc(' + (view.clientHeight - b.height) + 'px - ' + g + ')))';
    }
    var plate = _.peek({
      hosts: [table],
      find: function (t) { var c = t instanceof Element ? t.closest('[data-cut]') : null; return c && table.contains(c) ? c : null; },
      focused: function () { var a = document.activeElement; return a && a.hasAttribute && a.hasAttribute('data-cut') && table.contains(a) ? a : null; },
      ring: function (cell) { return document.activeElement === cell && cell.matches(':focus-visible'); },
      fill: fill
    });
    // A cell that wraps (data-wrap) is never cut: no stop, no plate. A cell that has started to wrap since it was marked is cut no longer, as React's (cell-peek.ts).
    function mark() {
      frame = 0;
      table.querySelectorAll('[data-wrap][data-cut]').forEach(function (cell) { cell.removeAttribute('data-cut'); cell.removeAttribute('tabindex'); plate.close(cell); });
      table.querySelectorAll('tbody > tr:not([data-empty]) > :is(td, th):not([data-wrap], [data-seat], [hidden]), thead > tr > th:not([data-sortable], [data-seat], [hidden])').forEach(function (cell) {
        var own = (cell.hasAttribute('tabindex') && !cell.hasAttribute('data-cut')) || cell.querySelector(FOCUSABLE);
        if (own) return;
        var cut = isCut(cell);
        if (cut && !cell.hasAttribute('data-cut')) { cell.setAttribute('data-cut', ''); cell.setAttribute('tabindex', '0'); }
        else if (!cut && cell.hasAttribute('data-cut')) { cell.removeAttribute('data-cut'); cell.removeAttribute('tabindex'); plate.close(cell); }
      });
      // The open plate follows its cell (React's cell-peek.ts): a cell the table no longer holds closes it, and one still cut whose text changed is read again.
      // A hovered cell removed before its wait ran opens nothing.
      var open = plate.current(), hovered = plate.hovered();
      if (open && !table.contains(open)) plate.close();
      else if (open && open.hasAttribute('data-cut')) plate.refresh();
      else if (!open && hovered && !table.contains(hovered)) plate.close();
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(mark); }
    // Which cells are cut changes with the table's box, its rows, its text and a user's own spacing (WCAG 1.4.12), which a style sets without touching the table's box.
    new ResizeObserver(schedule).observe(table);
    new MutationObserver(schedule).observe(table, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-wrap'] });
    var styles = new MutationObserver(schedule);
    styles.observe(document.head, { childList: true, subtree: true, characterData: true });
    styles.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'lang', 'dir'] });
    window.addEventListener('resize', schedule);
    if (document.fonts) document.fonts.ready.then(schedule);
    mark();
  }

  // ---- typed columns (geometry, DECISIONS 511 to 514): the fixed columns' sum, for the table's floor and the cap of a table with no text column ----
  // Every visible column with a type but the remainder (the text column while it shows, else the name) is fixed. Its own width is its type's plus its
  // --plus steps, read from the col's style (it changes only with the pointer and the window: the select column is 44 on touch and under 720). In a table
  // group, tables of one ordered schema share each slot: every col takes the widest its slot needs (--_slot), so their edges line up. The cap goes by the
  // declared columns: a group's is the largest of its tables' (fixed plus 320 and the rim), unless one declares a text column; then it takes the full row.
  function typeWidth(col) {
    var cs = getComputedStyle(col);
    return (parseFloat(cs.getPropertyValue('--_w')) || 0) + (parseFloat(cs.getPropertyValue('--plus')) || 0) * (parseFloat(cs.getPropertyValue('--basalt-space-4')) || 0);
  }
  function sizeTypes() {
    var all = [], schemas = new Map();
    document.querySelectorAll('table[data-fixed]').forEach(function (table) {
      var cols = Array.prototype.slice.call(table.querySelectorAll(':scope > colgroup > col[data-type]'));
      if (!cols.length) return;
      var type = function (c) { return c.getAttribute('data-type'); };
      var shown = cols.filter(function (c) { return !c.hidden; });
      var text = shown.some(function (c) { return type(c) === 'text'; });
      var host = table.closest('.table-wrap') || table;
      var t = { host: host, group: host.closest('.table-group'), declared: cols.some(function (c) { return type(c) === 'text'; }),
        fixed: shown.filter(function (c) { return type(c) !== 'text' && !(type(c) === 'name' && !text); }) };
      t.fixed.forEach(function (c) { c.__bhW = typeWidth(c); });
      all.push(t);
      if (!t.group) return;
      var key = shown.map(type).join(' ');
      if (!schemas.has(t.group)) schemas.set(t.group, new Map());
      var byKey = schemas.get(t.group);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(t);
    });
    all.forEach(function (t) { t.fixed.forEach(function (c) { c.__bhS = c.__bhW; }); });
    schemas.forEach(function (byKey) {
      byKey.forEach(function (ts) {
        if (ts.length < 2) return;
        ts[0].fixed.forEach(function (c, i) {
          var widest = Math.max.apply(null, ts.map(function (t) { return t.fixed[i] ? t.fixed[i].__bhW : 0; }));
          ts.forEach(function (t) { if (t.fixed[i]) t.fixed[i].__bhS = widest; });
        });
      });
    });
    var caps = new Map();
    all.forEach(function (t) {
      var sum = 0;
      t.fixed.forEach(function (c) {
        if (c.__bhS !== c.__bhW) c.style.setProperty('--_slot', c.__bhS + 'px'); else c.style.removeProperty('--_slot');
        sum += c.__bhS * (parseInt(c.getAttribute('span'), 10) || 1);
      });
      t.host.style.setProperty('--_fixed', sum + 'px');
      if (!t.group) return;
      var hs = getComputedStyle(t.host);
      var cap = t.declared ? Infinity : sum + parseFloat(hs.getPropertyValue('--basalt-size-list-width')) + parseFloat(hs.borderLeftWidth) + parseFloat(hs.borderRightWidth);
      caps.set(t.group, Math.max(caps.get(t.group) || 0, cap));
    });
    caps.forEach(function (cap, group) { if (cap === Infinity) group.style.removeProperty('--_cap'); else group.style.setProperty('--_cap', cap + 'px'); });
  }
  var typesFrame = 0;
  function scheduleTypes() { if (!typesFrame) typesFrame = requestAnimationFrame(function () { typesFrame = 0; sizeTypes(); }); }

  _.step(65, 'stillTable', function () {
    document.querySelectorAll('table[data-fixed]').forEach(function (table) {
      if (table.__bhStill) return;
      table.__bhStill = true;
      own(table);
      wireSort(table);
      wirePinned(table);
      wirePeek(table);
      // A column the reader hides or shows (hidden on its col) moves the remainder; the fixed widths hold.
      new MutationObserver(scheduleTypes).observe(table, { subtree: true, attributes: true, attributeFilter: ['hidden', 'data-type'] });
    });
    sizeTypes();
    if (!B.__bhTypes) { B.__bhTypes = true; window.addEventListener('resize', scheduleTypes); }
  });
})(window.Basalt);
