// The trace's newest-first feed, loaded on demand (the event-trace review of #229, Neon's size ruling): a root `TraceList` with `order="newest"` imports
// this the first time it mounts, so a trace that never asks for it (an agent's turn, an oldest-first stream) carries none of the gate, the release dock,
// the arrow-up glyph or the glyph engine. Built on its own in build.mjs, with what it needs inlined. Until it arrives the list draws every row (a row that
// arrives in that moment lands at once). Nothing here runs at import.

export { FeedDock, FeedSpoken, atHead, attachGate, commitRows, defaultNewLabel, dropList, engage, hearRows, makeGate, planRows, settle, whenAtHead } from "./newest-first";
