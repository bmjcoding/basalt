/* Basalt HTML script, kbd module: <span data-kbd="⌘ K"></span> becomes one chip per key, and on touch the chips wait for a hardware key. */
(function (B) {
  'use strict';
  var _ = B._;
  var esc = _.esc;
  var icon = _.icon;

  var MOD_ICON = { '⌘': 'Command', '⌥': 'Option', '⌃': 'Control' };
  var KEY_NAME = { '⌘': 'Meta', '⌥': 'Alt', '⌃': 'Control', '⇧': 'Shift', '↵': 'Enter', '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight', 'Esc': 'Escape', 'Ctrl': 'Control', '⌫': 'Backspace', '⇥': 'Tab' };

  // "Mod" is the platform's modifier (DECISIONS 244): ⌘ on Apple's systems, Ctrl elsewhere; "Mod Enter" draws ↵ on Apple's. A page's hydration runs after load, so there is no server form to mismatch.
  var apple = _.apple;
  var MOD = apple ? { Mod: '⌘', Enter: '↵' } : { Mod: 'Ctrl' };
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  /** Prose (data-doc): drawn as written, only Mod adapts, and Enter beside it. */
  function mod(keys) { return keys.indexOf('Mod') < 0 ? keys : keys.map(function (k) { return has(MOD, k) ? MOD[k] : k; }); }

  // Bound (m3 X2): a key the page binds names this machine's keys. Each key keeps its identity (MODS and EDIT: m the platform's modifier, c Command, t Control,
  // a Option or Alt, s Shift; e Return, b Delete, k Tab) and takes this machine's form and words (NAMES: Apple's chip, the others' chip, Apple's word, the others'
  // word). ↵ ⌫ ⇥ take theirs only in a chord; a key on its own is drawn as written. The leading modifiers are drawn in the platform's order (⌃ ⌥ ⇧ ⌘; a written
  // ⌘, then Ctrl Alt Shift). A written ⌘ stays ⌘.
  var MODS = { Mod: 'm', '⌘': 'c', Cmd: 'c', Command: 'c', '⌃': 't', Ctrl: 't', Control: 't', '⌥': 'a', Alt: 'a', Option: 'a', Opt: 'a', '⇧': 's', Shift: 's' };
  var EDIT = { '↵': 'e', Enter: 'e', Return: 'e', '⌫': 'b', Backspace: 'b', '⇥': 'k', Tab: 'k' };
  var NAMES = { m: ['⌘', 'Ctrl', 'Command', 'Control'], c: ['⌘', '⌘', 'Command', 'Command'], t: ['⌃', 'Ctrl', 'Control', 'Control'], a: ['⌥', 'Alt', 'Option', 'Alt'], s: ['⇧', 'Shift', 'Shift', 'Shift'],
    e: ['↵', 'Enter', 'Return', 'Enter'], b: ['⌫', 'Backspace', 'Delete', 'Backspace'], k: ['⇥', 'Tab', 'Tab', 'Tab'] };
  var FORM = apple ? 0 : 1;
  var ORDER = apple ? 'tasmc' : 'cmtas';
  function bound(keys) {
    var chord = keys.some(function (k) { return has(MODS, k); });
    var n = 0;
    while (n < keys.length && has(MODS, keys[n])) n++;
    return keys.slice(0, n).map(function (k) { return MODS[k]; }).sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).map(function (m) { return NAMES[m][FORM]; })
      .concat(keys.slice(n).map(function (k) { return has(MODS, k) ? NAMES[MODS[k]][FORM] : chord && has(EDIT, k) ? NAMES[EDIT[k]][FORM] : k; }));
  }

  /** One chip. Command, Option and Control are icons; everything else is Geist Mono text. aria-hidden: the control carries aria-keyshortcuts. */
  function kbd(key) {
    // Each chip is left as written by a page translator (m2 I3); the spoken words beside the chips still translate.
    return '<kbd class="kbd" translate="no" aria-hidden="true">' + (MOD_ICON[key] ? icon(MOD_ICON[key], { size: 12 }) : esc(key)) + '</kbd>';
  }

  /** A bound shortcut: one chip per key, 2px apart, in this machine's form. keys is an array such as ['Mod', 'K']. With doc, prose: drawn as written. */
  function kbdGroup(keys, doc) {
    return '<span class="kbd-group" aria-hidden="true">' + (doc ? mod(keys) : bound(keys)).map(kbd).join('') + '</span>';
  }

  /** ['Mod', 'K'] gives "Meta+K" on Apple's systems and "Control+K" elsewhere, for aria-keyshortcuts. */
  function keyshortcuts(keys) {
    return bound(keys).map(function (k) { return KEY_NAME[k] || (k.length === 1 ? k.toUpperCase() : k); }).join('+');
  }

  /** ['Mod', 'K'] gives "Command K" or "Control K": the shortcut in this machine's words, for the aria-describedby that goes with aria-keyshortcuts (the name stays "Copy", not "Copy C"). */
  function keywords(keys) {
    return bound(keys).map(function (k) { var id = has(MODS, k) ? MODS[k] : has(EDIT, k) ? EDIT[k] : ''; return id ? NAMES[id][FORM + 2] : KEY_NAME[k] || k.toUpperCase(); }).join(' ');
  }

  // Each chip is drawn once, for the shortcut and the platform, and nothing rewrites it.
  function hydrateKbd() {
    document.querySelectorAll('[data-kbd]').forEach(function (el) {
      var doc = el.hasAttribute('data-doc');
      el.outerHTML = kbdGroup(el.dataset.kbd.trim().split(/\s+/), doc).replace('class="kbd-group"', 'class="kbd-group"' + (doc ? ' data-doc' : ''));
    });
  }

  /* ------------------------------------------------------- hardware keyboard */

  // On a touch device (hover: none, pointer: coarse) shortcut chips are hidden by the CSS until a hardware key is
  // pressed. Tab, Escape, or a held Command, Control or Alt sets html[data-keyboard="hardware"] and remembers it for
  // the tab's session. Shift alone, arrows and "Unidentified" (a soft keyboard) do not.
  var KEYBOARD_KEY = 'basalt-keyboard';

  function hardwareKeyboard() { return document.documentElement.getAttribute('data-keyboard') === 'hardware'; }

  function isHardwareKey(e) {
    if (_.composing(e) || e.key === 'Unidentified' || e.key === 'Dead') return false;
    return e.key === 'Tab' || e.key === 'Escape' || e.metaKey || e.ctrlKey || e.altKey;
  }

  /** Restores the session's choice and, while still touch-only, listens (one passive, capture-phase keydown) for the first hardware key. */
  function initKeyboard() {
    var root = document.documentElement;
    try { if (sessionStorage.getItem(KEYBOARD_KEY) === 'hardware') root.setAttribute('data-keyboard', 'hardware'); } catch (e) { /* ignore */ }
    if (hardwareKeyboard() || root.__bhKeys) return;
    root.__bhKeys = true;
    var onKey = function (e) {
      if (!isHardwareKey(e)) return;
      document.removeEventListener('keydown', onKey, true);
      root.setAttribute('data-keyboard', 'hardware');
      try { sessionStorage.setItem(KEYBOARD_KEY, 'hardware'); } catch (err) { /* ignore */ }
    };
    document.addEventListener('keydown', onKey, { capture: true, passive: true });
  }

  B.kbdGroup = kbdGroup;
  B.hardwareKeyboard = hardwareKeyboard;
  // The palette draws its chips and binds its keys with these.
  _.kbd = { MOD_ICON: MOD_ICON, KEY_NAME: KEY_NAME, MODS: MODS, mod: mod, bound: bound, kbdGroup: kbdGroup, keyshortcuts: keyshortcuts, keywords: keywords };
  _.step(20, 'initKeyboard', initKeyboard);
  _.step(50, 'hydrateKbd', hydrateKbd);
})(window.Basalt);
