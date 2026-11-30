/* Basalt HTML script, peek-rows module: the row plate of a popup's rows (React's peek-popup.ts; micro-details m4, G4): the menu's, the combobox's, the filter
   checklist's and the palette's. A cut row opens whole on the row plate, the row itself raised to level 3: after the pointer's 600ms rest, or
   the keys' (the row they rest on, with no further key; a popup a key opened starts that wait at once), at once within the 400ms grace. Any key restarts the wait;
   typing or a filtered list ends the grace. The first Esc closes only the plate. A row whose text does not fit opens none and is shown whole (data-whole), its
   start brought into view once and its popup placed again; PageDown and PageUp step its port by 90% while it is taller than the port. Without hover there is
   no plate. A module of its own, so a page with only cut text or a still table never carries it. Needs the peek module.
   Source: tools/html-skill/src/modules/peek-rows.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;
  // Read on first use, not when the script loads: a module does no work at import beyond defining its part of window.Basalt.
  var noHover = null;
  function hoverless() { return (noHover = noHover || window.matchMedia('(hover: none)')).matches; }
  var range = null;
  function wide(el) {
    if (!el) return false;
    if (el.scrollWidth > el.clientWidth) return true;
    range = range || document.createRange();
    range.selectNodeContents(el);
    var cs = getComputedStyle(el);
    return range.getBoundingClientRect().width > el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5;
  }
  /** Every line box in a popup that a row plate's foot could cut through. */
  var LINES = '.menu-item-label, .menu-item-description, .menu-group-label, .menu-text, .combobox-option-label, .combobox-option-description, .filter-row-label, .row-label, .row-description, .row-group';
  /* The row itself raised to level 3 (the rim, shadow-overlay, radius 8, its own inline edges): every seat on the pixel it was on, the title's first line where it
     was, the cut title carrying on, then the description whole, growing downward. Its state is the row's: the lit row's fill and ink. False when it does not fit. */
  function fillRow(o, row, p) {
    var cs = getComputedStyle(row), r = row.getBoundingClientRect(), label = row.querySelector(o.label), desc = o.desc ? row.querySelector(o.desc) : null;
    p.textContent = '';
    p.setAttribute('data-kind', 'row');
    p.toggleAttribute('data-lit', row.matches(o.lit));
    ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'direction'].forEach(function (k) { p.style[k] = cs[k]; });
    p.style.left = r.left + 'px'; p.style.width = r.width + 'px'; p.style.top = '0px';
    p.style.paddingTop = '';
    var ps = getComputedStyle(p), rim = parseFloat(ps.borderLeftWidth), pad = parseFloat(ps.paddingLeft), lr = label.getBoundingClientRect();
    // The plate starts where the row's own plate does, so the lit fill never shows as a strip above it; the first line stays on its pixel.
    var plateTop = r.top + (parseFloat(getComputedStyle(row, '::before').top) || 0), padTop = Math.max(parseFloat(ps.paddingTop), lr.top - plateTop - rim);
    p.style.paddingTop = padTop + 'px';
    var top = lr.top - padTop - rim, ox = r.left + rim, oy = top + rim, start = r.left + rim + pad, end = r.right - rim - pad, rtl = cs.direction === 'rtl';
    Array.prototype.forEach.call(row.children, function (c) {
      if (c === label || c === desc || !c.getClientRects().length) return;
      var b = c.getBoundingClientRect(), k = c.cloneNode(true);
      k.removeAttribute('id');
      k.style.cssText += ';position:absolute;margin:0;box-sizing:border-box;left:' + (b.left - ox) + 'px;top:' + (b.top - oy) + 'px;width:' + b.width + 'px;height:' + b.height + 'px;color:' + getComputedStyle(c).color;
      p.appendChild(k);
    });
    var t = document.createElement('div'), seat = document.createElement('span'), n = document.createElement('span');
    t.className = 'peek-text';
    t.style.marginInlineStart = (rtl ? end - lr.right : lr.left - start) + 'px';
    seat.className = 'peek-seat';
    seat.style.width = Math.max(0, rtl ? lr.left - start : end - lr.right) + 'px';
    seat.style.height = cs.lineHeight;
    n.textContent = _.peekWords(label);
    n.style.color = getComputedStyle(label).color;
    t.appendChild(seat); t.appendChild(n);
    if (desc) {
      var d = document.createElement('span'), ds = getComputedStyle(desc);
      d.className = 'peek-detail';
      d.textContent = _.peekWords(desc);
      d.style.color = ds.color; d.style.fontSize = ds.fontSize; d.style.lineHeight = ds.lineHeight;
      t.appendChild(d);
    }
    p.appendChild(t);
    // The foot never ends inside a line below it (the next row's title, a wrapping description, a heading): it runs on to that line's end.
    p.style.top = top + 'px';
    p.style.paddingBottom = '';
    var foot = p.getBoundingClientRect().bottom, extra = 0, list = row.closest('[popover]') || row.parentElement;
    Array.prototype.forEach.call(list.querySelectorAll(LINES), function (el) {
      if (row.contains(el)) return;
      var b = el.getBoundingClientRect(), s = getComputedStyle(el), lh = parseFloat(s.lineHeight) || b.height;
      if (!b.height || b.top < r.top) return;
      var k = Math.max(0, Math.min(Math.floor((foot - b.top) / lh), Math.round(b.height / lh) - 1)), at = b.top + k * lh;
      var lead = Math.max(0, (Math.min(lh, b.height) - parseFloat(s.fontSize) * 1.2) / 2), inkTop = at + lead, inkBottom = Math.min(at + lh, b.bottom) - lead;
      if (foot < inkBottom && foot > inkTop) extra = Math.max(extra, inkBottom + 1 - foot);
    });
    if (extra) p.style.paddingBottom = 'calc(' + ps.paddingBottom + ' + ' + extra + 'px)';
    // Never past what is seen: a row near the foot lifts its plate in; taller than the room, it does not fit and the row is shown whole instead.
    var v = _.room(), h = p.getBoundingClientRect().height;
    if (h > v.h - 16) return false;
    p.style.top = Math.max(v.y + 8, Math.min(top, v.y + v.h - 8 - h)) + 'px';
    return true;
  }


  /* o: { host (holds the rows), row (a row), lit (the lit row), label, desc?, skip (rows the keys pass over), port (a row's scrolling port), mount? (the
     element the plate lives in: the popup's own shell), again? (places the popup again when a row grows), keys? (focus stays in a field that types into the
     rows, as the palette's: the keys are the input from the start) }. Returns a disposer: it removes every listener,
     observer and timer and the plate, so a list built again (the palette's each opening) leaves nothing behind. */
  function peekRows(o) {
    var host = o.host;
    if (host.__bhRows) return host.__bhRows;
    var byKeys = !!(o.keys || (_.lastKey && _.lastKey())), keyRow = null, armT = 0, last = null, api;
    function rowOf(t) { var r = t instanceof Element ? t.closest(o.row) : null; return r && host.contains(r) && !r.matches(o.skip) && !r.hasAttribute('data-whole') ? r : null; }
    function cut(r) { return !hoverless() && !!r && (wide(r.querySelector(o.label)) || (!!o.desc && wide(r.querySelector(o.desc)))); }
    function lit() { return rowOf(host.querySelector(o.lit)); }
    function popup() { return host.closest('[popover], dialog'); }
    api = _.peek({
      hosts: [host],
      mount: o.mount,
      find: function (t) { var r = rowOf(t); return cut(r) ? r : null; },
      focused: function () { return keyRow && keyRow.isConnected && keyRow.matches(o.lit) ? keyRow : null; },
      fill: function (r, p) { return fillRow(o, r, p); },
      ring: function () { return false; },
      press: function (r) { r.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); },
      whole: function (r) {
        keyRow = null;
        r.setAttribute('data-whole', '');
        var port = r.closest(o.port), fade = port && port.__bhFade;
        if (fade) fade.keep(r); else if (port) port.scrollTop += r.getBoundingClientRect().top - port.getBoundingClientRect().top - parseFloat(getComputedStyle(port).scrollPaddingTop || 0);
        // The popup is placed again, so a list above its opener grows upward and not over it.
        var again = o.again || (popup() && popup().__again);
        if (again) again();
      },
      escEnds: true
    });
    function arm() {
      clearTimeout(armT); armT = 0;
      var r = lit();
      if (!cut(r) || r === api.current()) return;
      if (api.inGrace()) { keyRow = r; api.open(r); } else armT = setTimeout(function () { armT = 0; if (byKeys && lit() === r) { keyRow = r; api.open(r); } }, 600);
    }
    var rows = new MutationObserver(function (recs) {
      var filtered = recs.some(function (x) { return x.type === 'childList' || x.attributeName === 'hidden'; });
      // A filtered list ends the grace, with or without a plate open.
      if (filtered) { if (api.current()) { api.close(null, true); keyRow = null; } else api.endGrace(); }
      var now = lit();
      if (now === last && !filtered) return;
      last = now;
      // The highlight moving on closes a plate and starts the grace; the pointer resting on the plate keeps it.
      var open = api.current();
      if (open && now && open !== now) { keyRow = null; api.close(); }
      if (byKeys) arm();
    });
    rows.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-highlighted', 'data-active', 'aria-selected', 'hidden'] });
    function live() { var pop = popup(); return host.isConnected && (pop ? pop.matches(':popover-open, [open]') : !!host.getClientRects().length); }
    function drives(a) {
      if (!a) return false;
      var pop = popup();
      if ((pop || o.mount || host).contains(a)) return true;
      return ['aria-activedescendant', 'aria-controls'].some(function (name) { var id = a.getAttribute(name), to = id && document.getElementById(id); return !!to && (host.contains(to) || to.contains(host)); });
    }
    function key(e) {
      if (/^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      // A key before the popup opens is the opening's (typing into a combobox): the keys are the input either way.
      byKeys = true;
      if (!live()) return;
      if (e.key === 'PageDown' || e.key === 'PageUp') {
        var r = host.querySelector(o.lit), port = r && r.closest(o.port);
        if (!r || !r.hasAttribute('data-whole') || !port || r.offsetHeight <= port.clientHeight || !drives(document.activeElement)) return;
        e.preventDefault(); e.stopPropagation();
        port.scrollTop += (e.key === 'PageDown' ? 1 : -1) * Math.round(port.clientHeight * 0.9);
        return;
      }
      // Typing ends the grace, with or without a plate open, so a list being filtered never flashes plates.
      var typing = e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete';
      if (typing) { if (api.current()) { api.close(null, true); keyRow = null; } else api.endGrace(); }
      if (armT || typing) setTimeout(arm, 0);
    }
    function pointer() { byKeys = false; clearTimeout(armT); armT = 0; }
    // A scroll that carries the row out of its port takes the plate down.
    function scroll() {
      var r = api.current(), port = r && r.closest(o.port);
      if (!port) return;
      var a = r.getBoundingClientRect(), b = port.getBoundingClientRect();
      if (a.bottom <= b.top || a.top >= b.bottom) api.close();
    }
    // A popup opened by a key: the row the keys are on starts its wait at once. Closed: a row shown whole stays whole only while it is open.
    function toggled(e) {
      if (e.newState === 'open') { byKeys = !!(_.lastKey && _.lastKey()); last = null; setTimeout(arm, 0); return; }
      api.close(null, true); keyRow = null;
      Array.prototype.forEach.call(host.querySelectorAll('[data-whole]'), function (r) { r.removeAttribute('data-whole'); });
    }
    window.addEventListener('keydown', key, true);
    document.addEventListener('pointermove', pointer, true);
    window.addEventListener('scroll', scroll, { capture: true, passive: true });
    var pop = popup();
    if (pop) pop.addEventListener('toggle', toggled);
    // Attached while the popup is already open (the menu's first opening, the palette): arm the row the keys are on now.
    if (byKeys) setTimeout(arm, 0);
    function dispose() {
      clearTimeout(armT);
      rows.disconnect();
      window.removeEventListener('keydown', key, true);
      document.removeEventListener('pointermove', pointer, true);
      window.removeEventListener('scroll', scroll, true);
      if (pop) pop.removeEventListener('toggle', toggled);
      Array.prototype.forEach.call(host.querySelectorAll('[data-whole]'), function (r) { r.removeAttribute('data-whole'); });
      api.dispose();
      host.__bhRows = null;
    }
    host.__bhRows = dispose;
    return dispose;
  }
  _.peekRows = peekRows;
  // Rows are cut only where the plate can answer: the mark that lets the CSS cut a popup's rows is written here, so a page whose script has not run shows them whole.
  _.step(64, 'peekRows', function () { document.documentElement.setAttribute('data-peek-rows', ''); });
})(window.Basalt);
