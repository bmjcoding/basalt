// The message tint's emitter (chat round, PR 4; Fable's decision, section 2.9): the one function that writes the tint's hooks, and the swatch's two private
// colours. It writes only a result the engine made and proved in this page (`messageTint` returned it, `ok`, frozen), so a hand-made object paints
// nothing and the thread stays neutral. It is its own module, with no colour arithmetic, so a thread that paints a tint never loads the engine for it
// (React's `Messenger` imports this alone; `useMessageTint` loads the engine on demand). Nothing runs at import.

/** The hooks, in the order they are written. Each is read only by the messenger's own rules, with section 2.2's paint as its fallback. */
export const MESSAGE_TINT_HOOKS = [
  "--basalt-message-own-fill",
  "--basalt-message-own-ink",
  "--basalt-message-own-ink-muted",
  "--basalt-message-own-line",
  "--basalt-message-own-well",
  "--basalt-message-own-mark",
  "--basalt-message-own-failed-rim",
  "--basalt-message-own-selection",
  "--basalt-message-their-fill",
  "--basalt-message-their-well",
];

// The results the engine proved, kept on the page's global under a registered symbol, so two copies of this module (one bundled into an app's Basalt,
// one imported from the tokens package) know the same results. Made on first use.
const provedSet = () => {
  const key = Symbol.for("@srasyndicate/basalt-tokens/message-tint");
  const global = /** @type {Record<symbol, WeakSet<object>>} */ (/** @type {unknown} */ (globalThis));
  return (global[key] ??= new WeakSet());
};

/** Called by the engine on a result it has proved. Not part of the public API. */
export function markProved(result) {
  provedSet().add(result);
  return result;
}

const VALUE = /^(#[0-9a-f]{6}|var\(--basalt-[a-z0-9-]+\)|rgb\(0 0 0 \/ 0\.24\))$/;

/** A proved result, or null. */
function proved(result) {
  if (!result || typeof result !== "object" || !Object.isFrozen(result) || result.ok !== true || !provedSet().has(result)) return null;
  return result;
}

/**
 * The hooks for a thread, as `light-dark()` pairs for an element's `style`: `{ "--basalt-message-own-fill": "light-dark(#…, #…)", … }`. Empty for a
 * neutral result, for one that is not `ok`, and for anything the engine did not make. Put it on a `Messenger` root (its `tint` prop does) or the setting's
 * preview, nowhere else.
 */
export function messageTintStyle(result) {
  const r = proved(result);
  /** @type {Record<string, string>} */
  const out = {};
  if (!r || !r.colors) return out;
  for (const name of MESSAGE_TINT_HOOKS) {
    const light = r.colors.light[name];
    const dark = r.colors.dark[name];
    if (light == null && dark == null) continue;
    if (!VALUE.test(light) || !VALUE.test(dark)) return {};
    out[name] = `light-dark(${light}, ${dark})`;
  }
  return out;
}

/**
 * A preset's swatch (two squares, theirs then yours): two private colours, `--_message-swatch-theirs` and `--_message-swatch-yours`, as `light-dark()`
 * pairs. Empty for a neutral result: the swatch's own fallbacks are the neutral thread's surface and plate.
 */
export function messageTintSwatchStyle(result) {
  const r = proved(result);
  /** @type {Record<string, string>} */
  const out = {};
  if (!r || !r.colors) return out;
  const pair = (name) => `light-dark(${r.colors.light[name]}, ${r.colors.dark[name]})`;
  out["--_message-swatch-theirs"] = pair("--basalt-message-their-fill");
  out["--_message-swatch-yours"] = pair("--basalt-message-own-fill");
  return out;
}
