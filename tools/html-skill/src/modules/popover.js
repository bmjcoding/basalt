/* Basalt HTML script, popover module: positions a native popup beside its opener and looks after its focus. The popup is a
   <div class="panel float popover" popover id="x"> and the opener a <button popovertarget="x">; the browser opens, light-dismisses and closes
   it on Esc. This adds what it does not: the position (below and at the start, flipped and kept inside what is seen), focus into the popup,
   focus back to the opener, closing when focus leaves, and the key mark: a popup a key opens or closes runs no transition (data-input="key"). The menu, the combobox and the tooltip use _.place and _.tabbables (a menu and a combobox popup keep focus where it is).
   Source: tools/html-skill/src/modules/popover.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;
  var seq = 0;
  // 8px (space-2) from every edge of what is seen, as React's positioners (micro-details m4, M3).
  var PAD = 8;
  // Every native popup except a tooltip, which the tooltip module looks after itself.
  var POPUP = '.float[popover]:not([role="tooltip"])';

  /** The focusable elements inside `el`, in order. */
  _.tabbables = function (el) {
    return Array.prototype.filter.call(el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'), function (n) {
      return n.getClientRects().length && !n.closest('[hidden],[inert]');
    });
  };

  /**
   * Puts `pop` (fixed, in the top layer) beside `anchor`, inside what is seen (_.room: the visual viewport, so an on-screen keyboard or a pinch shrinks the
   * room), 8px from each edge. o.side: bottom (default), top, left, right; o.align: start (default), center, end; o.offset: 6. In order: it flips to the
   * other side of its own axis when it does not fit and that side has more room (never to the other axis), takes the other alignment before it is pushed
   * along the edge, then shrinks to the room left and scrolls inside. Page chrome (the sticky bar, a tab bar) is not a wall: it may cover it.
   * Writes --available-height and --available-width (what the popup may fill: a sideways popup's width is its side's room, its height the whole vertical
   * room), --origin (where it grows from) and data-placed (the side).
   */
  _.place = function (pop, anchor, o) {
    o = o || {};
    var side = o.side || 'bottom';
    var align = o.align || 'start';
    var gap = o.offset == null ? 6 : o.offset;
    var a = anchor.getBoundingClientRect();
    var v = _.room();
    var L = v.x + PAD, T = v.y + PAD, R = v.x + v.w - PAD, D = v.y + v.h - PAD;
    var room = { top: a.top - gap - T, bottom: D - a.bottom - gap, left: a.left - gap - L, right: R - a.right - gap };
    var opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
    var vertical = side === 'top' || side === 'bottom';
    var st = pop.style;
    var px = function (n) { return Math.max(n, 0) + 'px'; };
    st.setProperty('--available-height', px(vertical ? Math.max(room.top, room.bottom) : D - T));
    st.setProperty('--available-width', px(vertical ? R - L : Math.max(room.left, room.right)));
    if ((vertical ? pop.offsetHeight : pop.offsetWidth) > room[side] && room[opposite[side]] > room[side]) side = opposite[side];
    st.setProperty(vertical ? '--available-height' : '--available-width', px(room[side]));
    var w = pop.offsetWidth;
    var h = pop.offsetHeight;
    var at = function (al) {
      return vertical
        ? { x: al === 'start' ? a.left : al === 'end' ? a.right - w : a.left + (a.width - w) / 2, y: side === 'bottom' ? a.bottom + gap : a.top - gap - h }
        : { x: side === 'right' ? a.right + gap : a.left - gap - w, y: al === 'start' ? a.top : al === 'end' ? a.bottom - h : a.top + (a.height - h) / 2 };
    };
    var fits = function (p) { return p.x >= L && p.y >= T && p.x + w <= R && p.y + h <= D; };
    var spot = at(align);
    // Along the opener's edge a popup that does not fit takes the other alignment (start for end, end for start) before it is pushed back inside.
    if (!fits(spot) && align !== 'center' && fits(at(align === 'start' ? 'end' : 'start'))) { align = align === 'start' ? 'end' : 'start'; spot = at(align); }
    var x = Math.max(L, Math.min(spot.x, R - w));
    var y = Math.max(T, Math.min(spot.y, D - h));
    st.left = Math.round(x) + 'px';
    st.top = Math.round(y) + 'px';
    var across = align === 'center' ? 'center' : align === 'start' ? 'left' : 'right';
    st.setProperty('--origin', vertical ? (side === 'bottom' ? 'top ' : 'bottom ') + across : (side === 'right' ? 'left ' : 'right ') + (align === 'center' ? 'center' : align === 'start' ? 'top' : 'bottom'));
    pop.setAttribute('data-placed', side);
  };

  // ---- the key mark (micro-details m4, K8): the input that causes a popup to open or close decides whether that one transition runs ----
  // A key (keydown, keyup, a click with no press count, typing) marks the turn it runs in; a pointer clears it. A toggle in that same turn is the key's:
  // beforetoggle, before the state changes, writes data-input="key" on the popup, and the CSS runs no transition for it. The mark is never a flag left by
  // an earlier key: it lives for one task. It is cleared once an open has painted, so a later press outside still eases out.
  // `lastKey` is the last input over the page (a key, or a pointer), which the menu reads to light its first row when a key opened it.
  var keyTurn = false, lastKey = false, turn = 0;
  _.lastKey = function () { return lastKey; };
  function byKey(e) {
    if (e.type === 'click' && e.detail !== 0) { keyTurn = false; return; }
    // Typing, not a checkbox's input after a press.
    if (e.type === 'input' && !e.inputType) return;
    if (e.type === 'keydown' && /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
    if (e.type === 'keydown') lastKey = true;
    keyTurn = true;
    clearTimeout(turn);
    turn = setTimeout(function () { keyTurn = false; }, 0);
  }
  /** Marks `pop` for the transition it is about to run: `key` true, false, or (undefined) by the turn it runs in. */
  _.inputMark = function (pop, key) {
    if (key == null ? keyTurn : key) pop.setAttribute('data-input', 'key'); else pop.removeAttribute('data-input');
  };
  function painted(pop) {
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (pop.matches(':popover-open')) pop.removeAttribute('data-input'); }); });
  }

  function anchorOf(pop, e) {
    return (e && e.source) || document.querySelector('[popovertarget="' + pop.id + '"]') || (pop.dataset.anchor && document.querySelector(pop.dataset.anchor));
  }

  function opened(pop, e) {
    var anchor = anchorOf(pop, e);
    pop.__anchor = anchor;
    if (!pop.hasAttribute('role')) pop.setAttribute('role', pop.matches('.menu') ? 'menu' : 'dialog');
    var title = pop.querySelector('.popover-title');
    if (title && !pop.hasAttribute('aria-labelledby') && !pop.hasAttribute('aria-label')) {
      title.id = title.id || 'bh-pop-' + (++seq);
      pop.setAttribute('aria-labelledby', title.id);
    }
    if (anchor) {
      anchor.setAttribute('aria-expanded', 'true');
      if (pop.matches('.menu')) markMenuOpener(anchor);
      else if (!anchor.hasAttribute('aria-haspopup')) anchor.setAttribute('aria-haspopup', pop.getAttribute('role') === 'menu' ? 'menu' : 'dialog');
      // Start and end are the opener's own: in a right-to-left page "end" is the left edge.
      var rtl = getComputedStyle(anchor).direction === 'rtl';
      var align = rtl && pop.dataset.align === 'end' ? 'start' : rtl && (!pop.dataset.align || pop.dataset.align === 'start') ? 'end' : pop.dataset.align;
      var again = function () { _.place(pop, anchor, { side: pop.dataset.side, align: align }); };
      again();
      pop.__again = again;
      // It follows a keyboard opening or closing, a pinch and a scroll while it is open.
      window.addEventListener('resize', again);
      window.addEventListener('scroll', again, true);
      if (window.visualViewport) { visualViewport.addEventListener('resize', again); visualViewport.addEventListener('scroll', again); }
    }
    if (!pop.__bhFocus) {
      pop.__bhFocus = true;
      pop.addEventListener('focusout', function (ev) {
        var to = ev.relatedTarget;
        if (to && !pop.contains(to) && to !== pop.__anchor && !(to.closest && to.closest('[popover]:popover-open')) && pop.matches(':popover-open')) pop.hidePopover();
      });
    }
    // A popup marked data-focus-self takes focus itself, as React's Sources panel does. Tab then walks the popup's own controls by the browser's own
    // rule, which React's portal gets from the page: Safari's Tab skips links by default and Option-Tab reaches them, so on Apple's WebKit the first
    // Tab from the panel reaches its button, and elsewhere its links come first. The walk is ours because WebKit's own Tab, from a popup in the top
    // layer, leaves it for the page's start. Back from the first control is the panel; past the last the popup closes and focus goes to the opener.
    if (pop.hasAttribute('data-focus-self')) {
      pop.setAttribute('tabindex', '-1');
      pop.focus({ preventScroll: true });
      if (!pop.__bhTab) {
        pop.__bhTab = true;
        var appleTab = /^Apple/.test(navigator.vendor || '');
        pop.addEventListener('keydown', function (ev) {
          if (ev.key !== 'Tab' || ev.defaultPrevented || _.composing(ev)) return;
          var links = !appleTab || ev.altKey;
          var list = _.tabbables(pop).filter(function (el) { return links || !el.matches('a[href], area[href]'); });
          var cur = document.activeElement;
          var at = cur === pop ? -1 : list.indexOf(cur);
          if (at < 0 && cur !== pop) {
            // A control the walk skips (a link a click focused): go on from its place in the popup.
            var after = list.length;
            for (var i = 0; i < list.length; i++) if (cur.compareDocumentPosition(list[i]) & 4) { after = i; break; }
            at = ev.shiftKey ? after : after - 1;
          }
          var next = at + (ev.shiftKey ? -1 : 1);
          ev.preventDefault();
          if (next >= list.length) { pop.hidePopover(); if (pop.__anchor) pop.__anchor.focus({ preventScroll: true }); return; }
          (next < 0 ? pop : list[next]).focus({ preventScroll: true });
        });
      }
    } else if (!pop.matches('[role="menu"], .combobox-popup')) {
      var first = _.tabbables(pop)[0];
      if (!first) pop.setAttribute('tabindex', '-1');
      (first || pop).focus({ preventScroll: true });
    }
  }

  function closed(pop) {
    if (pop.__again) {
      window.removeEventListener('resize', pop.__again); window.removeEventListener('scroll', pop.__again, true);
      if (window.visualViewport) { visualViewport.removeEventListener('resize', pop.__again); visualViewport.removeEventListener('scroll', pop.__again); }
      pop.__again = null;
    }
    var anchor = pop.__anchor;
    if (anchor) {
      anchor.setAttribute('aria-expanded', 'false');
      // Focus goes back to the opener when it was inside the popup (the browser does this too; this covers a popup closed from a script).
      if (pop.__had && (!document.activeElement || document.activeElement === document.body)) anchor.focus({ preventScroll: true });
    }
    pop.__had = false;
  }

  // A dropdown's opener takes no press (DECISIONS 476). The CSS knows a menu's opener by data-menu-opener, or by an aria-haspopup of menu or true. Each
  // opener is found by what it targets, never by where it sits: every button whose popovertarget (not a hide) or commandfor (toggle-popover or
  // show-popover) names a .menu's id is marked at init, before any press can happen, and opened() marks one added later. aria-haspopup="menu" is
  // written only where the author wrote none; an author's own value is kept.
  function markMenuOpener(el) {
    el.setAttribute('data-menu-opener', '');
    if (!el.hasAttribute('aria-haspopup')) el.setAttribute('aria-haspopup', 'menu');
  }
  function markMenuOpeners() {
    document.querySelectorAll('.menu[popover][id]').forEach(function (menu) {
      if (!menu.id) return;
      var id = CSS.escape(menu.id);
      document.querySelectorAll('[popovertarget="' + id + '"]').forEach(function (el) {
        if ((el.getAttribute('popovertargetaction') || '').toLowerCase() !== 'hide') markMenuOpener(el);
      });
      document.querySelectorAll('[commandfor="' + id + '"]').forEach(function (el) {
        if (/^(toggle|show)-popover$/i.test(el.getAttribute('command') || '')) markMenuOpener(el);
      });
    });
  }

  _.step(120, 'wirePopover', function () {
    markMenuOpeners();
    if (document.documentElement.__bhPopover) return;
    document.documentElement.__bhPopover = true;
    ['keydown', 'keyup', 'input', 'click'].forEach(function (t) { document.addEventListener(t, byKey, true); });
    document.addEventListener('pointerdown', function () { keyTurn = false; lastKey = false; }, true);
    document.addEventListener('beforetoggle', function (e) {
      var pop = e.target;
      if (!pop.matches || !pop.matches(POPUP)) return;
      _.inputMark(pop);
      if (e.newState === 'closed') pop.__had = pop.contains(document.activeElement);
    }, true);
    document.addEventListener('toggle', function (e) {
      var pop = e.target;
      if (!pop.matches || !pop.matches(POPUP)) return;
      // A plain popover's content moves into its port the first time it opens (cimip-gaps-3 t7); a popup that is its own list keeps its own.
      if (e.newState === 'open' && pop.matches('.popover') && !pop.matches('.menu, .combobox-popup, .filter-popup')) {
        var box = _.port(pop, 'popover-scroll', { axis: 'block', ring: 4 });
        // Named by its title, or else by its opener (given an id for it when it has none), as React's.
        _.scrollStop(box, function () {
          var t = pop.querySelector('.popover-title');
          if (t) { t.id = t.id || (pop.id || 'popover') + '-title'; return t.id; }
          var opener = pop.id ? document.querySelector('[popovertarget="' + CSS.escape(pop.id) + '"]') : null;
          if (opener) { opener.id = opener.id || pop.id + '-opener'; return opener.id; }
          return null;
        });
      }
      if (e.newState === 'open') { opened(pop, e); painted(pop); } else closed(pop);
    }, true);
  });
})(window.Basalt);
