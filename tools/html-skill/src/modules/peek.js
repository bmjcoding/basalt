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
     press on touch opens it, whole?(el): what to do when it does not fit, escEnds?: Esc ends the grace and is the plate's alone (a popup's rows), mount?: the
     element the plate is appended to (else the top-layer surface its first host sits in, or the body) }.
     Returns { close(el?, ends?), open(el), current(), inGrace(), endGrace(), dispose() }: dispose removes every listener, timer and the plate. */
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
      (cfg.mount || cfg.hosts[0].closest('dialog[open], [popover]') || document.body).appendChild(plate);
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
    function down(e) {
      if (e.pointerType !== 'touch') return;
      var el = cfg.find(e.target);
      if (!el) return;
      from = { x: e.clientX, y: e.clientY };
      clearTimeout(hold);
      hold = setTimeout(function () { open(el, true); }, 500);
    }
    function move(e) { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) { clearTimeout(hold); from = null; } }
    function up() { clearTimeout(hold); from = null; }
    function menu(e) { if (from || byTouch) e.preventDefault(); }
    function docDown(e) { if (byTouch && current && !(plate && plate.contains(e.target))) close(); }
    function key(e) {
      // A composing Esc is the input method's (m3 X1).
      if (e.key !== 'Escape' || !current || _.composing(e)) return;
      suppressed = current; close(cfg.escEnds); e.stopPropagation();
      // A popup's first Esc is the plate's alone: the popup and a dialog round it stay.
      if (cfg.escEnds) e.preventDefault();
    }
    // A scroll, and what is seen changing (an on-screen keyboard, a pinch), carry the plate with what it covers.
    function scroll(e) { if (current && plate && !(e && plate.contains(e.target)) && cfg.fill(current, plate) === false) close(); }
    var vv = window.visualViewport;
    cfg.hosts.forEach(function (h) {
      h.addEventListener('pointerover', over);
      h.addEventListener('pointerout', out);
      h.addEventListener('focusin', focusChange);
      h.addEventListener('focusout', focusChange);
      if (!cfg.holds) return;
      // A long press on touch opens it (500ms, a drift of 8px cancels); a touch anywhere else closes it.
      h.addEventListener('pointerdown', down);
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up);
      h.addEventListener('contextmenu', menu);
    });
    document.addEventListener('pointerdown', docDown, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('scroll', scroll, { capture: true, passive: true });
    if (vv) { vv.addEventListener('resize', scroll); vv.addEventListener('scroll', scroll); }
    return {
      close: function (el, ends) { if (!el || el === current) close(ends); },
      open: function (el) { open(el); },
      current: function () { return current; },
      inGrace: function () { return !!current || performance.now() - closedAt < 400; },
      endGrace: function () { closedAt = -1e9; },
      dispose: function () {
        close(); clearTimeout(wait); clearTimeout(leave); clearTimeout(hold);
        cfg.hosts.forEach(function (h) {
          ['pointerover', over, 'pointerout', out, 'focusin', focusChange, 'focusout', focusChange, 'pointerdown', down, 'pointermove', move, 'pointerup', up, 'contextmenu', menu].forEach(function (x, i, a) { if (i % 2 === 0) h.removeEventListener(x, a[i + 1]); });
        });
        document.removeEventListener('pointerdown', docDown, true);
        window.removeEventListener('keydown', key, true);
        window.removeEventListener('scroll', scroll, true);
        if (vv) { vv.removeEventListener('resize', scroll); vv.removeEventListener('scroll', scroll); }
        if (plate) plate.remove();
        plate = null;
      }
    };
  }
  _.peek = peek;

  /** An element's drawn words: without the visually hidden ones a control adds to its name ("Unread: "). */
  function words(el) { var c = el.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('.visually-hidden'), function (n) { n.remove(); }); return (c.textContent || '').replace(/\s+/g, ' ').trim(); }
  _.peekWords = words;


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
  /** Wires one `[data-lines]` text; returns its disposer (every observer, listener and timer, and the plate). */
  function wireText(el) {
    if (el.__bhLines) return el.__bhLines;
    el.__bhLines = function () {};
    var n = Number(el.getAttribute('data-lines'));
    if (n >= 1) el.style.setProperty('--_lines', String(Math.floor(n)));
    // An option of a list, a popup's row or a notification entry is read by its list's own controller; data-peek="off" only cuts.
    if (el.getAttribute('data-peek') === 'off' || el.closest('[role="option"], .menu-item, .filter-row, .notification')) return el.__bhLines;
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
    function focusIn() {
      armed = false; clearTimeout(armT);
      armT = setTimeout(function () { armed = true; if (el.hasAttribute('data-cut') && control.matches(':focus-visible')) api.open(el); }, 600);
    }
    function focusOut() { clearTimeout(armT); armed = false; }
    if (waits) { host.addEventListener('focusin', focusIn); host.addEventListener('focusout', focusOut); }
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
    var sizes = new ResizeObserver(schedule), words = new MutationObserver(schedule), root = new MutationObserver(schedule);
    sizes.observe(el);
    words.observe(el, { childList: true, subtree: true, characterData: true });
    root.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'lang', 'dir'] });
    if (document.fonts) document.fonts.ready.then(schedule);
    el.__bhLines = function () {
      cancelAnimationFrame(frame); clearTimeout(armT);
      sizes.disconnect(); words.disconnect(); root.disconnect();
      if (waits) { host.removeEventListener('focusin', focusIn); host.removeEventListener('focusout', focusOut); }
      api.dispose();
      el.__bhLines = null;
    };
    mark();
    return el.__bhLines;
  }

  /* One controller for a stable list of controls whose cut text it reads (the notification centre's entries; React's EntryText): the entry under the pointer, or
     the one keyboard focus is on, opens its first cut text on the text plate, and a title carries its cut line after it. o: { entry (an entry), text (its cut
     texts, in order), waits? (in a popup the keys wait 600ms) }. Rows can be replaced freely: it reads the list as it is. Returns { close(), dispose() }. */
  function peekList(list, o) {
    var armed = null, armT = 0;
    function textOf(entry) {
      var all = entry ? entry.querySelectorAll(o.text) : [];
      for (var i = 0; i < all.length; i++) if (isCut(all[i]) && !yields(all[i])) return all[i];
      return null;
    }
    function entryOf(t) { var e = t instanceof Element ? t.closest(o.entry) : null; return e && list.contains(e) ? e : null; }
    var api = peek({
      hosts: [list],
      find: function (t) { return textOf(entryOf(t)); },
      focused: function () {
        var a = document.activeElement, e = entryOf(a);
        if (!e || a !== e || !e.matches(':focus-visible')) { armed = null; return null; }
        return !o.waits || armed === e ? textOf(e) : null;
      },
      fill: fillText,
      press: function (t) { var e = entryOf(t); if (e) e.click(); }
    });
    function focusIn(e) {
      if (!o.waits) return;
      clearTimeout(armT); armed = null;
      var entry = entryOf(e.target);
      armT = setTimeout(function () { armed = entry; var t = textOf(entry); if (t && document.activeElement === entry && entry.matches(':focus-visible')) api.open(t); }, 600);
    }
    function focusOut() { clearTimeout(armT); armed = null; }
    list.addEventListener('focusin', focusIn);
    list.addEventListener('focusout', focusOut);
    return {
      close: function () { api.close(); },
      dispose: function () { clearTimeout(armT); list.removeEventListener('focusin', focusIn); list.removeEventListener('focusout', focusOut); api.dispose(); }
    };
  }
  _.peekList = peekList;

  _.peekText = wireText;
  _.step(64, 'peekText', function () {
    document.querySelectorAll('[data-lines]').forEach(wireText);
  });
})(window.Basalt);
