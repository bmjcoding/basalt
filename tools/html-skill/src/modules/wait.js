/* Basalt HTML script, wait module: Basalt.wait(button, work, { showAfter?, minShown? }) is React's usePressWait for a .btn, and Basalt.waitForm(form, handler)
   makes a form wait for its submit's answer (micro-details m3, F6). `work` is a promise, or a function that returns one (called only when the button is not
   already waiting). From the call the button is aria-busy, aria-disabled and data-busy (focus, label, width and ink kept; its own `disabled` untouched) and a
   press, Enter or Space on it calls nothing and submits or follows nothing; after showAfter (300ms) it shows the ring (data-loading). On the answer, either
   way, it is free at once, and the ring, once shown, stays until it has been up minShown (400ms). It returns the work's promise with the cleanup chained on:
   it settles as the work does, a rejection reaches the caller's catch, and one nobody handles is reported, as React's Button re-raises (never swallowed).
   Returns undefined when the button was busy. Basalt.wait.SHOW_AFTER and .MIN_SHOWN are the two timings (DECISIONS 247, 248), which the toast's action and
   toast.promise use too. Both helpers keep a button's ring in one place (`el._wait`), with one owner at a time: an older wait's timer never takes away a
   newer wait's ring, and a newer wait keeps a ring an older one was about to clear.
   Source: tools/html-skill/src/modules/wait.js (do not edit the copy in the skill folder). */
(function (B) {
  'use strict';

  /** A press while the button waits is not activation: no handler on it or above it runs, and no form is submitted. */
  function guard(e) {
    if (!this.hasAttribute('data-busy') || !this._wait || !this._wait.guards) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  var BUSY = { 'aria-busy': 'true', 'aria-disabled': 'true', 'data-busy': '' };
  function busy(el, on) { for (var k in BUSY) if (on) el.setAttribute(k, BUSY[k]); else el.removeAttribute(k); }
  function state(el) { return el._wait || (el._wait = {}); }

  // A bare label is put in a span once, so it hides under the ring in forced colours too (the core hides a busy button's children under the ring).
  function wrap(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) { var span = document.createElement('span'); el.insertBefore(span, n); span.appendChild(n); n = span; }
    }
  }
  /** The ring is the token's from now: a ring up already stays (an older clear is cancelled), else it shows after `after`. */
  function ringOn(el, token, after) {
    var s = state(el);
    s.owner = token;
    clearTimeout(s.clear);
    clearTimeout(s.show);
    if (!el.hasAttribute('data-loading')) s.show = setTimeout(function () { if (s.owner === token) { el.setAttribute('data-loading', ''); s.at = performance.now(); } }, after);
  }
  /** The token lets the ring go, once it has been up `min`; a ring another wait owns now is left to it. */
  function ringOff(el, token, min) {
    var s = state(el);
    if (s.owner !== token) return;
    clearTimeout(s.show);
    // A negative delay runs at once.
    if (el.hasAttribute('data-loading')) s.clear = setTimeout(function () { if (s.owner === token) { el.removeAttribute('data-loading'); s.owner = null; } }, min - (performance.now() - s.at));
    else s.owner = null;
  }

  function wait(el, work, o) {
    if (el.hasAttribute('data-busy')) return undefined;
    var p = typeof work === 'function' ? work() : work;
    if (!p || typeof p.then !== 'function') return p;
    o = o || {};
    var s = state(el), token = {};
    if (!s.on) { s.on = 1; el.addEventListener('click', guard, true); }
    s.guards = token;
    wrap(el);
    busy(el, true);
    ringOn(el, token, o.showAfter == null ? wait.SHOW_AFTER : o.showAfter);
    // Cleanup on both outcomes, chained so the one promise returned carries the outcome: a caller's catch handles a rejection, and an unhandled one is
    // still reported. Presses, aria-busy and aria-disabled end with the answer (a Retry in the ring's tail goes through); the ring keeps its minimum.
    var done = function () {
      if (s.guards === token) { s.guards = null; busy(el, false); }
      ringOff(el, token, o.minShown == null ? wait.MIN_SHOWN : o.minShown);
    };
    return p.then(function (v) { done(); return v; }, function (e) { done(); throw e; });
  }
  wait.SHOW_AFTER = 300;
  wait.MIN_SHOWN = 400;
  B.wait = wait;

  /** Every submitter the form owns: its submit buttons (one outside the form that names it included) and each image button whose form is this one. */
  function submitters(form) {
    var all = Array.prototype.filter.call(form.elements, function (el) { return (el.tagName === 'BUTTON' || el.tagName === 'INPUT') && el.type === 'submit'; });
    return all.concat(Array.prototype.filter.call(document.querySelectorAll('input[type="image"]'), function (el) { return el.form === form; }));
  }

  /* Basalt.waitForm(form, handler): the submit event is the one guard (a press, Enter, Mod+Enter); a submit another listener refused runs nothing. A handler that
     returns a promise makes the form wait (data-waiting), and marks the buttons that can be pressed, never `disabled`. Each mark has one owner: a newer wait
     takes a button over and keeps the aria values first saved; a wait gives back, at once and in its ring's delayed cleanup, only what it still owns. */
  function waitForm(form, handler) {
    var waiting = false;
    var onSubmit = function (e) {
      if (waiting) { e.preventDefault(); return; }
      if (e.defaultPrevented) return;
      var result = handler(e);
      if (!result || typeof result.then !== 'function') return;
      e.preventDefault();
      waiting = true;
      form.setAttribute('data-waiting', '');
      var token = {};
      // A button already disabled, or aria-disabled by its author (not by a wait), is passed over and keeps its disabled look.
      var buttons = submitters(form).filter(function (b) { return !b.matches(':disabled') && (b.getAttribute('aria-disabled') !== 'true' || (b._wait && b._wait.marks)); });
      buttons.forEach(function (b) {
        var s = state(b), held = s.marks;
        // A button another form's wait still marks keeps the values that wait saved.
        s.marks = { owner: token, ariaDisabled: held ? held.ariaDisabled : b.getAttribute('aria-disabled'), ariaBusy: held ? held.ariaBusy : b.getAttribute('aria-busy') };
        wrap(b);
        busy(b, true);
        ringOn(b, token, wait.SHOW_AFTER);
      });
      var put = function (b, name, value) { if (value == null) b.removeAttribute(name); else b.setAttribute(name, value); };
      var settle = function () {
        waiting = false;
        form.removeAttribute('data-waiting');
        buttons.forEach(function (b) {
          var s = state(b);
          if (!s.marks || s.marks.owner !== token) return;
          put(b, 'aria-disabled', s.marks.ariaDisabled);
          put(b, 'aria-busy', s.marks.ariaBusy);
          b.removeAttribute('data-busy');
          s.marks = null;
          ringOff(b, token, wait.MIN_SHOWN);
        });
      };
      return result.then(function (v) { settle(); return v; }, function (err) { settle(); throw err; });
    };
    form.addEventListener('submit', onSubmit);
    return function () { form.removeEventListener('submit', onSubmit); };
  }
  B.waitForm = waitForm;
})(window.Basalt);
