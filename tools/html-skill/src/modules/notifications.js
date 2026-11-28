/* Basalt HTML script, notifications module: Basalt.notifications(host, options) builds React's NotificationCentre into `host`: a bell button (a dot when
   anything is unread) that opens a popover of entries, with "Mark all as read" and "View all". It is presentational: the page owns the entries, their read
   state and persistence, and calls .setEntries(entries) when they change. Returns { setEntries, setReasons, open, close, dispose, element, button }; built again on the same host,
   the previous one is disposed first. Needs the popover and glide modules.
   Source: tools/html-skill/src/modules/notifications.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;
  var seq = 0;
  var MARK = { success: 'CheckCircle', warning: 'Warning', danger: 'XCircle', pending: 'Circle' };
  var CARET = '<svg class="icon notification-caret" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="%glyph:chevron-right%"/></svg>';
  var BELL = '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="%glyph:notifications%"/></svg>';

  /**
   *   Basalt.notifications(host, { entries: [{ id, title, description?, time, dateTime?, status?: 'success'|'warning'|'danger'|'pending', unread?, href?, current?,
   *     entries?: [...] (a group: its row opens to these; it is unread while any of them is, and a danger entry is lifted out of it), count? }],
   *     label?: 'Notifications', onSelect?(entry), onMarkAllRead?(), onClearAll?() (shows Clear all at the foot's start), onViewAll?(), viewAllHref?, side?: 'bottom', align?: 'end',
   *     wrap?: titles and lines wrap whole, direct (on an entry): addressed to the reader, the ringed dot and "for you", directLabel?: 'for you', count (on any entry): "×N" above 1,
   *     markAllReadReason? / clearAllReason?: why the action cannot run now (the button is off in place and described by the drawn reason), empty?: 'Nothing yet.',
   *     loading?: before the first setEntries, no count and no empty words })
   *   .setReasons({ markAllRead?, clearAll? }) changes the reasons.
   */
  function isGroup(e) { return !!(e.entries && e.entries.length); }
  // A link from the entries is written only when it passes core's check (relative, http, https, mailto or tel); any other row is a button.
  var href = _.safeHref;
  // Errors never group: a danger entry in a group is drawn at the top level, right after it, and a group left with none is not drawn.
  function drawn(list) {
    var out = [];
    list.forEach(function (e) {
      if (!isGroup(e)) return out.push(e);
      var kept = e.entries.filter(function (c) { return c.status !== 'danger'; });
      if (kept.length) out.push(kept.length === e.entries.length ? e : Object.assign({}, e, { entries: kept }));
      e.entries.forEach(function (c) { if (c.status === 'danger') out.push(c); });
    });
    return out;
  }

  // ---- an entry whose title or line is cut opens as the entry itself, raised (React's entries plate in peek-popup.ts) ----
  // One controller for the list, so the 400ms grace carries between entries and one plate is open. The plate is the entry's own hover plate at level 3, and
  // inside it a copy of the entry drawn as `wrap` draws it, its first line, dot, mark, "×N", caret and time on their pixels. Lit (the entry's hover look,
  // Highlight in forced colours) while the pointer is on the entry or the plate and the keys do not hold the bell; at rest otherwise, with the ring while the
  // entry has keyboard focus. The keys wait 600ms, at once within the grace; the first Esc closes only the plate. One that does not fit wraps in place.
  var noHover = window.matchMedia('(hover: none)'), range = null;
  function wide(el) {
    if (!el) return false;
    if (el.scrollWidth > el.clientWidth) return true;
    range = range || document.createRange();
    range.selectNodeContents(el);
    var cs = getComputedStyle(el);
    return range.getBoundingClientRect().width > el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5;
  }
  // An entry no longer whole: the marker and the padding that kept its first line go together.
  function unwhole(e) { e.removeAttribute('data-whole'); e.style.removeProperty('padding-top'); }
  /* Returns { close(), end(), dispose() }: end closes the plate session (the plate, every whole entry, the keys' wait and the grace) when the bell closes;
     dispose ends it and removes every listener, timer and the plate. */
  function entryPlates(list) {
    var armed = null, armT = 0, api;
    function entryOf(t) { var e = t instanceof Element ? t.closest('.notification') : null; return e && list.contains(e) && !e.hasAttribute('data-whole') ? e : null; }
    function cut(e) { return !noHover.matches && !!e && (wide(e.querySelector('.notification-title')) || wide(e.querySelector('.notification-line'))); }
    function focusedEntry() { var a = document.activeElement; return a && a.matches && a.matches('.notification:focus-visible') && list.contains(a) ? a : null; }
    // Lit while the pointer is on the entry or on its plate, as the one controller tracks it (the plate takes the pointer, so :hover is never read).
    function lit(e) { var port = e.closest('.notifications-scroll'); return !(port && port.hasAttribute('data-keys')) && (api.hovered() === e || (api.plateHovered() && api.current() === e)); }
    function fill(e, p) {
      var r = e.getBoundingClientRect(), inset = parseFloat(getComputedStyle(e, '::before').top) || 0, on = lit(e);
      p.textContent = '';
      p.setAttribute('data-kind', 'entry');
      p.toggleAttribute('data-lit', on);
      p.style.direction = getComputedStyle(e).direction;
      var rim = parseFloat(getComputedStyle(p).borderTopWidth), top = r.top + inset;
      var ul = document.createElement('ul'), li = document.createElement('li'), copy = e.cloneNode(true);
      ul.className = 'notifications-list'; ul.setAttribute('data-wrap', ''); ul.style.margin = '0'; ul.style.padding = '0'; ul.inert = true;
      [copy].concat([].slice.call(copy.querySelectorAll('[id]'))).forEach(function (n) { n.removeAttribute('id'); });
      copy.removeAttribute('data-peeking'); copy.removeAttribute('data-hovered'); copy.toggleAttribute('data-pressing', on); copy.setAttribute('tabindex', '-1');
      var text = e.querySelector('.notification-text') || e;
      var content = Math.max.apply(null, [].map.call(e.children, function (c) { return c.getBoundingClientRect().bottom; }));
      copy.style.cssText += ';box-sizing:border-box;width:' + r.width + 'px;min-height:0;align-content:start;margin-inline:' + (-rim) + 'px;padding-top:' + Math.max(0, text.getBoundingClientRect().top - top - rim) + 'px;padding-bottom:' + Math.max(0, r.bottom - inset - rim - content) + 'px';
      li.appendChild(copy); ul.appendChild(li); p.appendChild(ul);
      p.style.width = r.width + 'px'; p.style.left = r.left + 'px'; p.style.top = top + 'px'; p.style.paddingBottom = '';
      // The foot never ends inside a line of the list below it: it runs on to that line's end.
      var foot = p.getBoundingClientRect().bottom, extra = 0;
      [].forEach.call(list.querySelectorAll('.notification-title, .notification-line, .notification-time'), function (el) {
        if (e.contains(el)) return;
        var b = el.getBoundingClientRect(), s = getComputedStyle(el), lh = parseFloat(s.lineHeight) || b.height;
        if (!b.height || b.top < r.top) return;
        var k = Math.max(0, Math.min(Math.floor((foot - b.top) / lh), Math.round(b.height / lh) - 1)), at = b.top + k * lh;
        var lead = Math.max(0, (Math.min(lh, b.height) - parseFloat(s.fontSize) * 1.2) / 2), bottom = Math.min(at + lh, b.bottom) - lead;
        if (foot < bottom && foot > at + lead) extra = Math.max(extra, bottom + 1 - foot);
      });
      if (extra) p.style.paddingBottom = extra + 'px';
      // The plate never leaves the entry: with no room for it below the entry's top in what is seen (8px from the edge), the entry wraps in place instead.
      var v = _.room();
      return p.getBoundingClientRect().bottom <= v.y + v.h - 8;
    }
    api = _.peek({
      hosts: [list],
      row: entryOf,
      find: function (t) { var e = entryOf(t); return cut(e) ? e : null; },
      focused: function () { var e = focusedEntry(); return e && cut(e) && armed === e ? e : null; },
      fill: fill,
      ring: function (e) { return focusedEntry() === e; },
      press: function (e) { e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); },
      whole: function (e) {
        // No plate has room below the entry: it wraps in place while the bell is open (its list is drawn again when it changes), its first line, seats and
        // time on their pixels (the padding takes a touch row's re-centring), its start brought clear of the fade only when the fade hides it.
        var text = e.querySelector('.notification-text') || e, was = text.getBoundingClientRect().top;
        e.setAttribute('data-whole', '');
        var moved = was - text.getBoundingClientRect().top;
        if (Math.abs(moved) > 0.01) e.style.paddingTop = (parseFloat(getComputedStyle(e).paddingTop) + moved) + 'px';
        var port = e.closest('.notifications-scroll');
        if (port) { var gap = e.getBoundingClientRect().top - (port.getBoundingClientRect().top + port.clientTop + (parseFloat(getComputedStyle(port).scrollPaddingTop) || 0)); if (gap < 0) port.scrollTop += gap; }
      },
      escEnds: true
    });
    // The keys wait 600ms in the bell, at once within the grace.
    function focusIn(e) {
      clearTimeout(armT); armed = null;
      var entry = entryOf(e.target);
      if (!entry) return;
      if (api.inGrace()) { armed = entry; if (cut(entry) && entry.matches(':focus-visible')) api.open(entry); return; }
      armT = setTimeout(function () { armed = entry; if (cut(entry) && document.activeElement === entry && entry.matches(':focus-visible')) api.open(entry); }, 600);
    }
    function focusOut() { clearTimeout(armT); armed = null; }
    list.addEventListener('focusin', focusIn);
    list.addEventListener('focusout', focusOut);
    function end() {
      clearTimeout(armT); armed = null;
      api.close(null, true);
      [].forEach.call(list.querySelectorAll('.notification[data-whole]'), unwhole);
    }
    return {
      close: function () { api.close(); },
      end: end,
      dispose: function () { end(); list.removeEventListener('focusin', focusIn); list.removeEventListener('focusout', focusOut); api.dispose(); }
    };
  }

  function notifications(host, options) {
    var o = options || {};
    if (typeof host === 'string') host = document.querySelector(host);
    // Built again on the same host: the previous bell goes first, with every listener, timer and plate it holds.
    if (host.__bhNotifications) host.__bhNotifications.dispose();
    var id = 'bh-notes-' + (++seq);
    var label = o.label || 'Notifications';
    var entries = drawn(o.entries || []);
    // Before the first answer (`loading` until the first setEntries): no count and no empty words.
    var waiting = !!o.loading;
    var directWords = o.directLabel || 'for you';
    var reasons = { markAllRead: o.markAllReadReason || '', clearAll: o.clearAllReason || '' };
    // Which groups are open, by entry id, so a new list from setEntries keeps them.
    var opened = {};
    // A placement the popover module knows, else the default: an option never reaches the markup as written.
    var side = _.pick(o.side, ['top', 'bottom', 'left', 'right'], 'bottom');
    var align = _.pick(o.align, ['start', 'center', 'end'], 'end');
    var viewAllHref = href(o.viewAllHref);
    // The bell is hung at a bar's end when it is the bar's last control (DECISIONS 336): `edge: 'end'`, or data-edge on its host.
    var edge = _.pick(o.edge || host.getAttribute('data-edge'), ['start', 'end'], '');
    host.innerHTML =
      '<button type="button" class="btn" data-variant="ghost" data-icon-only' + (edge ? ' data-edge="' + edge + '"' : '') + ' popovertarget="' + id + '" aria-haspopup="dialog">' + BELL + '<span class="notifications-dot" aria-hidden="true" hidden></span></button>' +
      '<div class="panel float popover notifications" popover id="' + id + '" data-side="' + side + '" data-align="' + align + '" aria-labelledby="' + id + '-title">' +
        '<div class="notifications-head"><h2 class="popover-title notifications-title" id="' + id + '-title">' + _.esc(label) + '</h2><span class="notifications-count"></span>' +
          '<button type="button" class="btn notifications-mark" data-variant="ghost" data-size="sm" data-edge="end">Mark all as read</button></div>' +
        '<p class="notifications-empty" hidden></p>' +
        '<div class="notifications-scroll"><span class="plate" aria-hidden="true"></span><ul class="notifications-list"' + (o.wrap ? ' data-wrap' : '') + '></ul></div>' +
        '<div class="notifications-foot"></div>' +
      '</div>';
    var button = host.firstElementChild;
    var pop = host.lastElementChild;
    var dot = button.querySelector('.notifications-dot');
    var count = pop.querySelector('.notifications-count');
    var mark = pop.querySelector('.notifications-mark');
    var empty = pop.querySelector('.notifications-empty');
    empty.textContent = o.empty || 'Nothing yet.';
    var head = pop.querySelector('.notifications-head');
    var scroll = pop.querySelector('.notifications-scroll');
    // The list fades at each edge that hides entries (cimip-gaps-3 t7); an entry's ring sits at 0 outside its plate.
    scroll.__bhFade = _.scrollFade(scroll, { axis: 'block', ring: 2 });
    var list = pop.querySelector('.notifications-list');
    // An entry whose title or line is cut opens as the entry itself, raised: one controller on the stable list (micro-details m4, G4; the decider's answer 2).
    list.__bhPeek = entryPlates(list);
    var foot = pop.querySelector('.notifications-foot');
    foot.innerHTML = (o.onClearAll ? '<button type="button" class="btn notifications-clear" data-variant="ghost" data-size="sm" data-edge="start">Clear all</button>' : '') + (viewAllHref
      ? '<a class="btn" data-variant="ghost" data-size="sm" data-edge="end" href="' + _.esc(viewAllHref) + '"><span>View all</span></a>'
      : '<button type="button" class="btn" data-variant="ghost" data-size="sm" data-edge="end"><span>View all</span></button>');
    var viewAll = foot.lastElementChild;
    var clear = pop.querySelector('.notifications-clear');
    var unglide;
    // A reason line under the head's row (or the foot's), from the band's start edge: drawn and referenced only while the action would otherwise run.
    function reason(control, band, words, applies, key) {
      if (!control) return;
      var line = band.querySelector('.notifications-reason[data-for="' + key + '"]');
      if (words && applies) {
        if (!line) { line = document.createElement('p'); line.className = 'notifications-reason'; line.id = id + '-' + key; line.setAttribute('data-for', key); band.appendChild(line); }
        line.textContent = words;
        control.setAttribute('aria-describedby', line.id);
        control.setAttribute('aria-disabled', 'true');
      } else {
        if (line) line.remove();
        control.removeAttribute('aria-describedby');
      }
    }

    function leave() { if (pop.matches(':popover-open')) pop.hidePopover(); }

    // One rule for the row, the dot, the count and Mark all as read: a group is unread while any of its entries is (its own flag is ignored).
    function isUnread(e) { return isGroup(e) ? e.entries.some(function (c) { return !!c.unread; }) : !!e.unread; }
    // Unread and for the reader, counted as unread is: an unread child of a group counts, and a group's own flag is ignored.
    function isDirect(e) { return isGroup(e) ? e.entries.some(function (c) { return !!(c.unread && c.direct); }) : !!(e.unread && e.direct); }
    function row(e, index, group) {
      var st = e.status || 'neutral';
      var link = group ? null : href(e.href);
      var tag = link ? 'a' : 'button';
      var unread = isUnread(e);
      var direct = unread && isDirect(e);
      // The count is the app's only as a whole number above 0 (above 1 on an entry that is not a group), so nothing else reaches the markup.
      var n = group ? (Number.isInteger(e.count) && e.count > 0 ? e.count : e.entries.length) : Number.isInteger(e.count) && e.count > 1 ? e.count : 0;
      // A cut title or line is read whole on the text plate (the peek module; micro-details m4, G4): in the bell the keys wait for it.
      var title = '<span class="notification-title" data-lines="1">' + (unread ? '<span class="visually-hidden">' + (direct ? 'Unread, ' + _.esc(directWords) + ': ' : 'Unread: ') + '</span>' : '') + _.esc(e.title) + (n ? '<span class="visually-hidden">, ' + n + ' times</span>' : '') + '</span>';
      return '<' + tag + (tag === 'a' ? ' href="' + _.esc(link) + '"' : ' type="button"') + ' class="notification" data-index="' + index + '" data-id="' + _.esc(e.id) + '"' + (unread ? ' data-unread' : '') + (direct ? ' data-direct' : '') + ' data-status="' + _.esc(st) + '"' +
        (e.current ? ' data-current aria-current="' + (tag === 'a' ? 'page' : 'true') + '"' : '') + (group ? ' data-group aria-expanded="' + !!opened[e.id] + '" aria-controls="' + group + '"' : '') + '>' +
        '<span class="notification-dot" aria-hidden="true"></span><span class="notification-mark" aria-hidden="true">' + (MARK[st] ? _.icon(MARK[st]) : '') + '</span>' +
        '<span class="notification-text">' + (n ? '<span class="notification-head">' + title + '<span class="notification-count" aria-hidden="true">×' + n + '</span>' + (group ? CARET : '') + '</span>' : title) +
        (e.description ? '<span class="notification-line" data-lines="1">' + _.esc(e.description) + '</span>' : '') + '</span>' +
        '<time class="notification-time"' + (e.dateTime ? ' datetime="' + _.esc(e.dateTime) + '"' : '') + '>' + _.esc(e.time) + '</time></' + tag + '>';
    }

    function render() {
      // The entry that holds focus keeps it when it is still there after the list is drawn again.
      var held = list.contains(document.activeElement) && document.activeElement.dataset.id;
      var unread = entries.reduce(function (n, e) { return n + (isGroup(e) ? e.entries.filter(function (c) { return c.unread; }).length : e.unread ? 1 : 0); }, 0);
      var direct = entries.reduce(function (n, e) { return n + (isGroup(e) ? e.entries.filter(function (c) { return c.unread && c.direct; }).length : e.unread && e.direct ? 1 : 0); }, 0);
      button.setAttribute('aria-label', unread > 0 ? label + ', ' + unread + ' unread' + (direct > 0 ? ', ' + direct + ' ' + directWords : '') : label);
      dot.hidden = unread === 0;
      button.toggleAttribute('data-direct', direct > 0);
      // "3 unread" is drawn and ", 1 for you" said (the longer line does not fit beside the title and the button at 360); before the first answer the seat is blank.
      count.textContent = waiting && entries.length === 0 ? '' : unread + ' unread';
      if (direct > 0 && !(waiting && entries.length === 0)) { var said = document.createElement('span'); said.className = 'visually-hidden'; said.textContent = ', ' + direct + ' ' + directWords; count.appendChild(said); }
      // Stays mounted and keeps focus when nothing is left to mark: disabled in place.
      if (unread === 0) mark.setAttribute('aria-disabled', 'true'); else mark.removeAttribute('aria-disabled');
      if (clear) { if (entries.length === 0) clear.setAttribute('aria-disabled', 'true'); else clear.removeAttribute('aria-disabled'); }
      reason(mark, head, reasons.markAllRead, unread > 0, 'mark');
      reason(clear, foot, reasons.clearAll, entries.length > 0, 'clear');
      empty.hidden = entries.length > 0 || waiting;
      scroll.hidden = entries.length === 0;
      // A group's row opens its entries in place, indented under its words (at once: the reveal's track is React's); focus stays on the row.
      // The entries are drawn again: a plate open over an old one goes with it (the list's one controller reads the new ones).
      if (list.__bhPeek) list.__bhPeek.close();
      list.innerHTML = entries.map(function (e, i) {
        if (!isGroup(e)) return '<li>' + row(e, i) + '</li>';
        var gid = id + '-g' + i;
        return '<li>' + row(e, i, gid) + '<ul class="notification-entries" id="' + gid + '"' + (opened[e.id] ? '' : ' hidden') + '>' +
          e.entries.map(function (c, j) { return '<li>' + row(c, i + '.' + j) + '</li>'; }).join('') + '</ul></li>';
      }).join('');
      if (held) [].some.call(list.querySelectorAll('.notification'), function (el) { return el.dataset.id === held && (el.focus(), true); });

    }

    list.addEventListener('click', function (ev) {
      var el = ev.target.closest('.notification');
      if (!el) return;
      var at = el.dataset.index.split('.');
      if (el.hasAttribute('data-group')) {
        var open = el.getAttribute('aria-expanded') !== 'true';
        opened[entries[Number(at[0])].id] = open;
        el.setAttribute('aria-expanded', String(open));
        document.getElementById(el.getAttribute('aria-controls')).hidden = !open;
        return;
      }
      var e = entries[Number(at[0])];
      if (o.onSelect) o.onSelect(at.length > 1 ? e.entries[Number(at[1])] : e);
      leave();
    });
    mark.addEventListener('click', function () { if (mark.getAttribute('aria-disabled') !== 'true' && o.onMarkAllRead) o.onMarkAllRead(); });
    if (clear) clear.addEventListener('click', function () { if (clear.getAttribute('aria-disabled') !== 'true') o.onClearAll(); });
    viewAll.addEventListener('click', function () { if (o.onViewAll) o.onViewAll(); leave(); });
    pop.addEventListener('toggle', function (ev) {
      if (ev.newState === 'open') unglide = _.glide(scroll, scroll.firstElementChild, { active: '.notification[data-hovered]', item: '.notification', press: '.notification' });
      else {
        if (unglide) { unglide(); unglide = null; }
        // The bell closed: its plate session ends (the plate, every entry made whole, the keys' wait), so it opens again at rest.
        list.__bhPeek.end();
      }
    });
    render();
    var api = {
      element: pop,
      button: button,
      setEntries: function (next) { waiting = false; entries = drawn(next || []); render(); },
      setReasons: function (next) { reasons = { markAllRead: (next && next.markAllRead) || '', clearAll: (next && next.clearAll) || '' }; render(); },
      open: function () { pop.showPopover({ source: button }); },
      close: leave,
      // Removes what the bell holds outside its own elements: the plate and its listeners, the glide and the list's fade.
      dispose: function () {
        if (host.__bhNotifications !== api) return;
        host.__bhNotifications = null;
        if (unglide) { unglide(); unglide = null; }
        list.__bhPeek.dispose();
        list.__bhPeek = null;
        scroll.__bhFade.stop();
      }
    };
    host.__bhNotifications = api;
    return api;
  }

  B.notifications = notifications;
})(window.Basalt);
