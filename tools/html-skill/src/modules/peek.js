/* Basalt HTML script, peek module: the plate that shows cut text whole (React's cell-peek.ts and the text plate in peek-plate.ts). One controller, `_.peek`, opens a
   level-3 plate (`.cell-peek`: the rim, shadow-overlay, radius 8) over what is cut on hover (after the tooltip's 600ms wait, at once within 400ms of another closing)
   or on keyboard focus. It meets WCAG 1.4.13: Esc closes it without moving the pointer or focus (captured, so a dialog round it stays open), the pointer can move onto
   it, and it stays until hover and focus have both left. It is aria-hidden: the cut element holds the words. The still table's cut cells use it, and so does
   `[data-lines]` text (cut to one line, or clamped to n): while it is cut it is a stop of its own (`data-cut`, `tabindex="0"`), or, inside a control (a link, a button,
   a summary, a label or a widget role), the control is the stop and the plate opens from its hover and focus, and a press on the plate is a press on the control.
   Without hover there is no plate inside a control: the core CSS shows the text whole there. `data-peek="off"` cuts and opens nothing.
   Source: tools/html-skill/src/modules/peek.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;
  var CONTROL = 'a[href], button, summary, label, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="checkbox"], [role="radio"], [role="switch"], [role="treeitem"]';
  var FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [role="checkbox"], [role="button"]';

  /* cfg: { hosts: [elements that hear hover and focus], find(target) -> the cut element or null, focused() -> the cut element focus is on or null, fill(el, plate)
     (false when the whole text does not fit the room), ring?(el) -> whether the plate carries the focus ring (default: focus is on it), press?(el), holds?: a long
     press on touch opens it, whole?(el): what to do when it does not fit, escEnds?: Esc ends the grace and is the plate's alone (a popup's rows) }.
     Returns { close(el?, ends?), open(el), current(), inGrace() }. */
  function peek(cfg) {
    var plate = null, current = null, hovered = null, suppressed = null, wait = 0, leave = 0, hold = 0, closedAt = -1e9, plateHovered = false, byTouch = false, from = null;
    function inHosts(n) { return n instanceof Node && cfg.hosts.some(function (h) { return h.contains(n); }); }
    function make() {
      if (plate) return plate;
      plate = document.createElement('div');
      plate.className = 'cell-peek';
      plate.setAttribute('aria-hidden', 'true');
      plate.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { clearTimeout(leave); plateHovered = true; } });
      plate.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'touch') return;
        plateHovered = false;
        if (!(e.relatedTarget instanceof Node && current && (current.contains(e.relatedTarget) || (cfg.press && inHosts(e.relatedTarget))))) hovered = null;
        settle();
      });
      // The plate keeps focus where it is, and a press on it is a press on what it covers.
      plate.addEventListener('pointerdown', function (e) { if (cfg.press) e.preventDefault(); });
      plate.addEventListener('click', function () { var t = current; if (!t || !cfg.press) return; close(); cfg.press(t); });
      // In the top-layer surface its element sits in (a modal <dialog>, an open popover), or the page: appended to the body, a plate over a modal dialog's text
      // would be under the dialog and inert.
      var surface = cfg.hosts[0].closest('dialog[open], [popover]');
      (surface || document.body).appendChild(plate);
      return plate;
    }
    function open(el, touch) {
      clearTimeout(wait); clearTimeout(leave);
      if (suppressed === el) return;
      var p = make();
      if (cfg.fill(el, p) === false) { if (current && current !== el) close(); if (cfg.whole) cfg.whole(el); return; }
      if (current && current !== el) current.removeAttribute('data-peeking');
      current = el;
      byTouch = !!touch;
      p.toggleAttribute('data-focus', cfg.ring ? cfg.ring(el) : cfg.focused() === el);
      p.setAttribute('data-open', '');
      el.setAttribute('data-peeking', '');
    }
    function close(ends) {
      clearTimeout(wait); clearTimeout(leave);
      if (current) current.removeAttribute('data-peeking');
      if (!current || !plate) { current = null; return; }
      plate.removeAttribute('data-open'); plate.removeAttribute('data-focus');
      current = null; byTouch = false; plateHovered = false; closedAt = ends ? -1e9 : performance.now();
    }
    // It stays while the pointer is on its element or the plate, or focus is on its element; it goes when all of them have left.
    function settle() {
      clearTimeout(leave);
      leave = setTimeout(function () {
        if (byTouch) return;
        var f = cfg.focused();
        if (f && f !== suppressed) { if (current !== f) open(f); return; }
        if ((hovered && current === hovered) || plateHovered) return;
        close();
      }, 100);
    }
    function over(e) {
      if (e.pointerType === 'touch') return;
      var el = cfg.find(e.target);
      if (!el || el === hovered) return;
      hovered = el; clearTimeout(wait); clearTimeout(leave);
      if (current === el) return;
      if (current || performance.now() - closedAt < 400) open(el); else wait = setTimeout(function () { open(el); }, 600);
    }
    function out(e) {
      if (e.pointerType === 'touch') return;
      var el = cfg.find(e.target);
      if (!el || el !== hovered) return;
      var to = e.relatedTarget;
      if (to instanceof Node && (el.contains(to) || (plate && plate.contains(to)) || (cfg.press && inHosts(to)))) return;
      hovered = null; clearTimeout(wait);
      if (suppressed === el) suppressed = null;
      settle();
    }
    function focusChange() {
      requestAnimationFrame(function () {
        var f = cfg.focused();
        if (suppressed && suppressed !== f) suppressed = null;
        if (f) { if (current !== f) open(f); else if (plate) plate.setAttribute('data-focus', ''); return; }
        if (current && !byTouch) settle();
      });
    }
    cfg.hosts.forEach(function (h) {
      h.addEventListener('pointerover', over);
      h.addEventListener('pointerout', out);
      h.addEventListener('focusin', focusChange);
      h.addEventListener('focusout', focusChange);
      if (!cfg.holds) return;
      // A long press on touch opens it (500ms, a drift of 8px cancels); a touch anywhere else closes it.
      h.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'touch') return;
        var el = cfg.find(e.target);
        if (!el) return;
        from = { x: e.clientX, y: e.clientY };
        clearTimeout(hold);
        hold = setTimeout(function () { open(el, true); }, 500);
      });
      h.addEventListener('pointermove', function (e) { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) { clearTimeout(hold); from = null; } });
      h.addEventListener('pointerup', function () { clearTimeout(hold); from = null; });
      h.addEventListener('contextmenu', function (e) { if (from || byTouch) e.preventDefault(); });
    });
    document.addEventListener('pointerdown', function (e) { if (byTouch && current && !(plate && plate.contains(e.target))) close(); }, true);
    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !current) return;
      suppressed = current; close(cfg.escEnds); e.stopPropagation();
      // A popup's first Esc is the plate's alone: the popup and a dialog round it stay.
      if (cfg.escEnds) e.preventDefault();
    }, true);
    window.addEventListener('scroll', function (e) { if (current && plate && !(plate.contains(e.target)) && cfg.fill(current, plate) === false) close(); }, { capture: true, passive: true });
    return {
      close: function (el, ends) { if (!el || el === current) close(ends); },
      open: function (el) { open(el); },
      current: function () { return current; },
      inGrace: function () { return !!current || performance.now() - closedAt < 400; }
    };
  }
  _.peek = peek;

  // ---- a popup's rows (React's row plate on Menu, Select, Combobox, the checklist and the command rows; micro-details m4, G4) ----
  var noHover = window.matchMedia('(hover: none)');
  function wide(el) {
    if (!el) return false;
    if (el.scrollWidth > el.clientWidth) return true;
    range = range || document.createRange();
    range.selectNodeContents(el);
    var cs = getComputedStyle(el);
    return range.getBoundingClientRect().width > el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5;
  }
  /** An element's drawn words: without the visually hidden ones a control adds to its name ("Unread: "). */
  /** Every line box in a popup that a row plate's foot could cut through. */
  var LINES = '.menu-item-label, .menu-item-description, .menu-group-label, .menu-text, .combobox-option-label, .combobox-option-description, .filter-row-label, .row-label, .row-description, .row-group';
  function words(el) { var c = el.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('.visually-hidden'), function (n) { n.remove(); }); return (c.textContent || '').replace(/\s+/g, ' ').trim(); }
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
    n.textContent = words(label);
    n.style.color = getComputedStyle(label).color;
    t.appendChild(seat); t.appendChild(n);
    if (desc) {
      var d = document.createElement('span'), ds = getComputedStyle(desc);
      d.className = 'peek-detail';
      d.textContent = words(desc);
      d.style.color = ds.color; d.style.fontSize = ds.fontSize; d.style.lineHeight = ds.lineHeight;
      t.appendChild(d);
    }
    p.appendChild(t);
    // The foot never ends inside a line below it (the next row's title, a wrapping description, a heading): it runs on to that line's end.
    p.style.top = top + 'px';
    p.style.paddingBottom = '';
    var foot = p.getBoundingClientRect().bottom, extra = 0, list = row.closest('[popover], .command-results') || row.parentElement;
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

  /* o: { host (holds the rows), row (a row), lit (the lit row), label, desc?, skip (rows the keys pass over), port (a row's scrolling port) }. Pointer: the shared
     600ms rest, at once within the grace. Keys: the row they rest on opens after the same wait, at once within the grace; any key restarts it, and typing or a
     filtered list ends the grace. The first Esc closes only the plate. A row whose text does not fit opens none and is shown whole (data-whole), its start brought
     into view once, its popup placed again; PageDown and PageUp step its port by 90% while it is taller than the port. Without hover there is no plate. */
  function peekRows(o) {
    var host = o.host;
    if (host.__bhRows) return;
    host.__bhRows = true;
    var byKeys = false, keyRow = null, armT = 0, last = null, api;
    function rowOf(t) { var r = t instanceof Element ? t.closest(o.row) : null; return r && host.contains(r) && !r.matches(o.skip) && !r.hasAttribute('data-whole') ? r : null; }
    function cut(r) { return !noHover.matches && !!r && (wide(r.querySelector(o.label)) || (!!o.desc && wide(r.querySelector(o.desc)))); }
    function lit() { return rowOf(host.querySelector(o.lit)); }
    function popup() { return host.closest('[popover], dialog'); }
    api = peek({
      hosts: [host],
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
        var pop = popup();
        if (pop && pop.__again) pop.__again();
      },
      escEnds: true
    });
    function arm() {
      clearTimeout(armT); armT = 0;
      var r = lit();
      if (!cut(r) || r === api.current()) return;
      if (api.inGrace()) { keyRow = r; api.open(r); } else armT = setTimeout(function () { armT = 0; if (byKeys && lit() === r) { keyRow = r; api.open(r); } }, 600);
    }
    new MutationObserver(function (recs) {
      var filtered = recs.some(function (x) { return x.type === 'childList' || x.attributeName === 'hidden'; });
      if (filtered && api.current()) { api.close(null, true); keyRow = null; }
      var now = lit();
      if (now === last && !filtered) return;
      last = now;
      // The highlight moving on closes a plate and starts the grace; the pointer resting on the plate keeps it.
      var open = api.current();
      if (open && now && open !== now) { keyRow = null; api.close(); }
      if (byKeys) arm();
    }).observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-highlighted', 'data-active', 'aria-selected', 'hidden'] });
    function live() { var pop = popup(); return host.isConnected && (pop ? pop.matches(':popover-open, [open]') : !!host.getClientRects().length); }
    function drives(a) {
      if (!a) return false;
      var pop = popup();
      if ((pop || host).contains(a)) return true;
      return ['aria-activedescendant', 'aria-controls'].some(function (name) { var id = a.getAttribute(name), to = id && document.getElementById(id); return !!to && (host.contains(to) || to.contains(host)); });
    }
    window.addEventListener('keydown', function (e) {
      if (!live() || /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      byKeys = true;
      if (e.key === 'PageDown' || e.key === 'PageUp') {
        var r = host.querySelector(o.lit), port = r && r.closest(o.port);
        if (!r || !r.hasAttribute('data-whole') || !port || r.offsetHeight <= port.clientHeight || !drives(document.activeElement)) return;
        e.preventDefault(); e.stopPropagation();
        port.scrollTop += (e.key === 'PageDown' ? 1 : -1) * Math.round(port.clientHeight * 0.9);
        return;
      }
      var typing = e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete';
      if (typing && api.current()) { api.close(null, true); keyRow = null; }
      if (armT || typing) setTimeout(arm, 0);
    }, true);
    document.addEventListener('pointermove', function () { byKeys = false; clearTimeout(armT); armT = 0; }, true);
    // A scroll that carries the row out of its port takes the plate down.
    window.addEventListener('scroll', function () {
      var r = api.current(), port = r && r.closest(o.port);
      if (!port) return;
      var a = r.getBoundingClientRect(), b = port.getBoundingClientRect();
      if (a.bottom <= b.top || a.top >= b.bottom) api.close();
    }, { capture: true, passive: true });
    // A row shown whole stays whole while the popup is open.
    var pop = popup();
    if (pop) pop.addEventListener('toggle', function (e) {
      if (e.newState !== 'closed') return;
      api.close(null, true); keyRow = null;
      Array.prototype.forEach.call(host.querySelectorAll('[data-whole]'), function (r) { r.removeAttribute('data-whole'); });
    });
  }
  _.peekRows = peekRows;

  // ---- `[data-lines]`: text cut to one line or clamped to n, read whole on the plate ----
  var range = null;
  function isCut(el) {
    if (el.querySelector(FOCUSABLE)) return false;
    var n = Number(el.getAttribute('data-lines'));
    if (!(n >= 1)) return false;
    if (n > 1) return el.scrollHeight > el.clientHeight + 1;
    if (el.scrollWidth > el.clientWidth) return true;
    range = range || document.createRange();
    range.selectNodeContents(el);
    var cs = getComputedStyle(el);
    return range.getBoundingClientRect().width > el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5;
  }
  /** A notification's line yields to its title's plate when the title is cut too: that plate holds both (micro-details m4, G4). */
  function yields(el) { var t = el.matches('.notification-line') && el.closest('.notification-text'); t = t && t.querySelector('.notification-title[data-lines]'); return !!t && isCut(t); }
  function fillText(el, p) {
    // The room is what is seen (the visual viewport), as a popup's.
    var cs = getComputedStyle(el), v = _.room(), g = 'var(--basalt-space-2)';
    p.setAttribute('data-kind', 'text');
    p.removeAttribute('data-lit');
    p.textContent = words(el);
    var line = el.matches('.notification-title') && el.closest('.notification-text');
    line = line && line.querySelector('.notification-line[data-lines]');
    if (line && isCut(line)) {
      var after = document.createElement('span'), ls = getComputedStyle(line);
      after.className = 'peek-detail';
      after.textContent = words(line);
      after.style.color = ls.color; after.style.fontSize = ls.fontSize; after.style.lineHeight = ls.lineHeight;
      p.appendChild(after);
    }
    ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing', 'wordSpacing', 'lineHeight', 'color', 'textAlign', 'direction'].forEach(function (k) { p.style[k] = cs[k]; });
    // The plate's first line starts on the pixel the text starts on; it is at least the text's width and at most the wider of that and size-popover-max, inside the viewport.
    var r = el.getBoundingClientRect(), ps = getComputedStyle(p), inset = parseFloat(ps.borderLeftWidth) + parseFloat(ps.paddingLeft), own = r.width + 2 * inset;
    var room = 'calc(' + v.w + 'px - 2 * ' + g + ')';
    p.style.minWidth = 'min(' + own + 'px, ' + room + ')';
    p.style.maxWidth = 'min(max(' + own + 'px, var(--basalt-size-popover-max)), ' + room + ')';
    p.style.left = '0px'; p.style.top = '0px';
    var b = p.getBoundingClientRect(), want = cs.direction === 'rtl' ? r.right + inset - b.width : r.left - inset;
    p.style.left = 'max(calc(' + v.x + 'px + ' + g + '), min(' + want + 'px, calc(' + (v.x + v.w - b.width) + 'px - ' + g + ')))';
    p.style.top = 'max(calc(' + v.y + 'px + ' + g + '), min(' + (r.top - inset) + 'px, calc(' + (v.y + v.h - b.height) + 'px - ' + g + ')))';
  }
  function wireText(el) {
    if (el.__bhLines) return;
    el.__bhLines = true;
    var n = Number(el.getAttribute('data-lines'));
    if (n >= 1) el.style.setProperty('--_lines', String(Math.floor(n)));
    // An option of a list, or a popup's row, is read by its list or its row's plate; data-peek="off" only cuts.
    if (el.getAttribute('data-peek') === 'off' || el.closest('[role="option"], .menu-item, .filter-row')) return;
    var host = el.parentElement && el.parentElement.closest(CONTROL);
    var control = host && host.tagName === 'LABEL' ? host.control : host;
    // In a popup (a notification entry in the bell) the keys wait: focus opens the plate after the tooltip's 600ms (micro-details m4, G4).
    var waits = !!(host && el.closest('[popover]')), armed = false, armT = 0;
    var api = peek({
      hosts: host ? [host].concat(control && !host.contains(control) ? [control] : []) : [el],
      find: function (t) { return t instanceof Node && (host || el).contains(t) && el.hasAttribute('data-cut') ? el : null; },
      focused: function () {
        var a = document.activeElement;
        if (!el.hasAttribute('data-cut')) return null;
        if (!host) return a === el && el.matches(':focus-visible') ? el : null;
        if (!(control && a === control && control.matches(':focus-visible'))) { armed = false; return null; }
        return !waits || armed ? el : null;
      },
      fill: fillText,
      press: host ? function () { host.click(); } : null,
      holds: !host
    });
    if (waits) {
      host.addEventListener('focusin', function () {
        armed = false; clearTimeout(armT);
        armT = setTimeout(function () { armed = true; if (el.hasAttribute('data-cut') && control.matches(':focus-visible')) api.open(el); }, 600);
      });
      host.addEventListener('focusout', function () { clearTimeout(armT); armed = false; });
    }
    function mark() {
      var cut = isCut(el) && !yields(el);
      if (cut === el.hasAttribute('data-cut')) return;
      el.toggleAttribute('data-cut', cut);
      if (!host) { if (cut) el.setAttribute('tabindex', '0'); else el.removeAttribute('tabindex'); }
      if (!cut) api.close(el);
    }
    var frame = 0;
    function schedule() { if (!frame) frame = requestAnimationFrame(function () { frame = 0; mark(); }); }
    // Measured again when its box or its words change, when the fonts arrive, and on a reader's own spacing (WCAG 1.4.12), which a root style sets without touching its box.
    new ResizeObserver(schedule).observe(el);
    new MutationObserver(schedule).observe(el, { childList: true, subtree: true, characterData: true });
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'lang', 'dir'] });
    if (document.fonts) document.fonts.ready.then(schedule);
    mark();
  }

  _.peekText = wireText;
  _.step(64, 'peekText', function () {
    // Rows are cut only where the plate can answer: the mark that lets the CSS cut a popup's rows is written here, so a page whose script has not run shows them whole.
    document.documentElement.setAttribute('data-peek-rows', '');
    document.querySelectorAll('[data-lines]').forEach(wireText);
  });
})(window.Basalt);
