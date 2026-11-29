/* Basalt HTML script, tooltip module: <button data-tooltip="Save"> shows a tooltip on hover (after a short wait, or at once when another has
   just closed) and on keyboard focus, and Esc, leaving, pressing or scrolling dismisses it. The pointer may move onto the tooltip and it stays
   (WCAG 1.4.13). It supplements a control's name; it never replaces one. Not on touch. data-tooltip-side="top|bottom|left|right" (default top);
   data-tooltip-keys="⌘ K" draws a real shortcut as chips (the kbd module). Needs the popover module for its position.
   Source: tools/html-skill/src/modules/tooltip.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';
  var _ = B._;
  var DELAY = 600;
  var GRACE = 400;
  // Hover and keyboard focus each hold the tooltip open: leaving one does not close it while the other still holds it.
  var hovered = false;
  var tip;
  var trigger;
  var timer;
  var closedAt = -1e9;

  function make() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'float tooltip';
    tip.id = 'bh-tooltip';
    tip.setAttribute('popover', 'manual');
    tip.setAttribute('role', 'tooltip');
    tip.addEventListener('pointerenter', function () { clearTimeout(timer); hovered = true; });
    tip.addEventListener('pointerleave', function (e) { if (trigger && trigger.contains(e.relatedTarget)) return; hovered = false; leave(); });
    return tip;
  }

  /** Opens the tooltip on `el`; `key` when keyboard focus opened it, which runs no entrance (micro-details m4, K8). */
  function show(el, key) {
    clearTimeout(timer);
    if (trigger === el && tip && tip.matches(':popover-open')) return;
    var t = make();
    // It lives in the top-layer surface its opener sits in (a modal <dialog>, an open popover), or the page: a tooltip on the body is inert behind a modal
    // and cannot be hovered (micro-details m4, M4). Checked on every show, since one tooltip serves every opener.
    var home = el.closest('dialog[open], [popover]') || document.body;
    if (t.parentNode !== home) {
      if (t.matches(':popover-open')) t.hidePopover();
      home.appendChild(t);
    }
    var fresh = !t.matches(':popover-open');
    if (trigger && trigger !== el) release(trigger);
    trigger = el;
    // A tip built outside its opener keeps the opener's palette scope (cimip-gaps-3 T9).
    var scope = el.closest('[data-palette]');
    if (scope && scope !== document.documentElement) t.setAttribute('data-palette', scope.getAttribute('data-palette')); else t.removeAttribute('data-palette');
    /* basalt:palettes */
    // On a page composed with palettes it keeps the opener's theme too (cimip-gaps-3 T10); a plain page's script is as before.
    var themed = el.closest('[data-theme]');
    if (themed && themed !== document.documentElement) t.setAttribute('data-theme', themed.getAttribute('data-theme')); else t.removeAttribute('data-theme');
    /* /basalt:palettes */
    var keys = el.getAttribute('data-tooltip-keys');
    var parts = keys && _.kbd ? keys.trim().split(/\s+/) : null;
    t.innerHTML = _.esc(el.getAttribute('data-tooltip')) + (parts ? _.kbd.kbdGroup(parts) + '<span class="visually-hidden"> (' + _.esc(_.kbd.keywords(parts)) + ')</span>' : '');
    if (parts) el.setAttribute('aria-keyshortcuts', _.kbd.keyshortcuts(parts));
    var by = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (by.indexOf(t.id) < 0) el.setAttribute('aria-describedby', by.concat(t.id).join(' '));
    // Moving from one tooltip straight to the next, or opening within the grace period, is at once.
    if (fresh) {
      if (performance.now() - closedAt < GRACE) t.setAttribute('data-instant', ''); else t.removeAttribute('data-instant');
      if (key) t.setAttribute('data-input', 'key'); else t.removeAttribute('data-input');
      t.showPopover();
    }
    _.place(t, el, { side: el.getAttribute('data-tooltip-side') || 'top', align: 'center' });
  }

  function release(el) {
    var by = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (id) { return id && id !== 'bh-tooltip'; });
    if (by.length) el.setAttribute('aria-describedby', by.join(' ')); else el.removeAttribute('aria-describedby');
  }

  function focused() { return !!trigger && trigger.matches(':focus-visible'); }
  /** The pointer has left the opener and the tooltip (the gap between them is the tooltip's own, in tooltip.css): it closes, unless keyboard focus holds it. */
  function leave() {
    clearTimeout(timer);
    if (!focused()) hide();
  }

  /** Closes it; `key` when Esc or a blur closed it, which runs no exit. A pointer leaving keeps the exit. */
  function hide(key) {
    clearTimeout(timer);
    hovered = false;
    if (!tip || !tip.matches(':popover-open')) return;
    if (key) tip.setAttribute('data-input', 'key'); else tip.removeAttribute('data-input');
    tip.hidePopover();
    closedAt = performance.now();
    if (trigger) release(trigger);
    trigger = null;
  }

  function within(e) { return e.target.closest ? e.target.closest('[data-tooltip]') : null; }

  function wire() {
    if (document.documentElement.__bhTooltip) return;
    document.documentElement.__bhTooltip = true;
    document.addEventListener('pointerover', function (e) {
      var el = within(e);
      if (!el || e.pointerType === 'touch' || el.contains(e.relatedTarget)) return;
      clearTimeout(timer);
      hovered = true;
      if (trigger === el && tip && tip.matches(':popover-open')) return;
      var wait = tip && tip.matches(':popover-open') ? 0 : performance.now() - closedAt < GRACE ? 0 : DELAY;
      if (wait) timer = setTimeout(function () { show(el); }, wait); else show(el);
    });
    document.addEventListener('pointerout', function (e) {
      var el = within(e);
      if (!el || el.contains(e.relatedTarget)) return;
      clearTimeout(timer);
      if (tip && tip.contains(e.relatedTarget)) return;
      hovered = false;
      if (trigger === el) leave();
    });
    document.addEventListener('focusin', function (e) { var el = within(e); if (el && e.target.matches(':focus-visible')) show(el, true); });
    document.addEventListener('focusout', function (e) { if (within(e) && !hovered) hide(true); });
    document.addEventListener('pointerdown', function (e) { if (within(e)) hide(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !_.composing(e) && tip && tip.matches(':popover-open')) { e.preventDefault(); e.stopPropagation(); hide(true); } }, true);
    window.addEventListener('scroll', hide, true);
  }
  _.step(135, 'wireTooltip', wire);
})(window.Basalt);
