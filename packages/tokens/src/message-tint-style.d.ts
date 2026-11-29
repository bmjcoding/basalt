// Types for the message tint's emitter (chat round, PR 4). Copied into dist/js/message-tint-style.d.ts by build.mjs.
import type { MessageTint } from "./message-tint.js";

export declare const MESSAGE_TINT_HOOKS: readonly string[];
/** The hooks as `light-dark()` pairs for an element's style; empty for Neutral, a result that is not `ok`, or one the engine did not make. */
export declare function messageTintStyle(result: MessageTint | null | undefined): Record<string, string>;
/** A preset's swatch colours (`--_message-swatch-theirs`, `--_message-swatch-yours`); empty for Neutral. */
export declare function messageTintSwatchStyle(result: MessageTint | null | undefined): Record<string, string>;
/** Not part of the public API: the engine marks a result it proved. */
export declare function markProved<T extends object>(result: T): T;
