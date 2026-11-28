// Round 89: micro-details m4, popup orchestration and clipping (DECISIONS 405 and 409; the decision is micro-details/m4/decision.md, final, with its
// revisions after the final positions). Before and after for what changes a shipped part's pixels: the width cap and the cut row's plate (both themes, forced
// colours with the lit row), the popup's 8px edge, a keyboard-opened menu closing, and a sheet's scrim entry. Built by Opus; the implementation has not been
// reviewed; the tests are written and not run (DECISIONS 359). Synthetic data in two unlike domains: a seed library and a ferry timetable.
// "Before" is main's own rule put back in a review layer over this build (the width cap, the key path, the scrim's clock), or main's own default passed as a
// prop (collisionPadding 5): each says which.

import * as React from "react";

import {
  Button, Combobox, DialogTitle, NotificationCenter, NotificationList, Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuTrigger, Select, Sheet, SheetBody, SheetContent, SheetHeader, SheetTrigger,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const NOT_REVIEWED = "Decided by the council's heavy round (micro-details m4, under the handoff of DECISIONS 405 and 409); built by Opus; the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

const SEED = "Brandywine, a pink beefsteak tomato saved from the 1987 allotment harvest and grown out every second year";
const FERRY = "Ardrossan to Brodick, the 07:00 sailing, vehicles booked ahead, foot passengers at the terminal";

/** "Before": main's rules put back over this build, in a layer declared after basalt's, while the shot is taken. */
const BEFORE = `@layer review-options {
  html[data-r89-before] .basalt-menu { max-width: none; }
  html[data-r89-before] .basalt-select-popup, html[data-r89-before] .basalt-menu.basalt-combobox-popup { max-width: none; }
  html[data-r89-before] .basalt-menu-item-label { overflow: visible; text-overflow: clip; white-space: nowrap; }
  html[data-r89-before] :is(.basalt-menu, .basalt-popover)[data-input="key"] { transition-duration: var(--basalt-duration-base); }
  html[data-r89-before] :is(.basalt-menu, .basalt-popover)[data-input="key"][data-ending-style] { opacity: 0; transform: scale(0.98); transition-duration: calc(var(--basalt-duration-base) * 0.75); }
  html[data-r89-before] .basalt-sheet-backdrop:not([data-side="top"]):not([data-ending-style]) { transition-duration: var(--basalt-duration-slow); }
  html[data-r89-before] .basalt-peek { display: none; }
  html[data-r89-before] .basalt-select-trigger > .basalt-select-value { display: inline; line-height: inherit; overflow: visible; word-break: normal; -webkit-line-clamp: none; line-clamp: none; }
  html[data-r89-before] .basalt-select-lead > .basalt-select-value { display: block; line-height: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; word-break: normal; -webkit-line-clamp: none; line-clamp: none; }
}`;

function useBefore(on: boolean) {
  React.useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-r89-before", on);
    return () => document.documentElement.removeAttribute("data-r89-before");
  }, [on]);
}

// ---- the width cap and the cut row's plate ----

function Rows({ state }: { state: string }) {
  const before = state.startsWith("before");
  useBefore(before);
  return (
    <div style={{ display: "flex", gap: "var(--basalt-space-8)", flexWrap: "wrap", alignItems: "flex-start", minHeight: 520 }}>
      <style>{BEFORE}</style>
      <div>
        <p style={label}>{before ? "Before (main): a plain menu had no cap and its labels no ellipsis, so a long label widened it past 320, to the window" : "This build: at most 320 (size-popover-max), a long label cut with an ellipsis; resting on the lit row opens it whole on the row plate"}</p>
        <Menu defaultOpen modal={false}>
          <MenuTrigger render={<Button>Seed library</Button>} />
          <MenuContent>
            <MenuItem>Borrow a packet</MenuItem>
            <MenuItem data-wt-peek="">{SEED}</MenuItem>
            <MenuItem description="Return what you saved, labelled with the year and the plot">Return seeds</MenuItem>
            <MenuGroup><MenuGroupLabel>Swap days at the community garden, the first Saturday of each month</MenuGroupLabel><MenuItem>Next swap</MenuItem></MenuGroup>
          </MenuContent>
        </Menu>
      </div>
    </div>
  );
}

function Lists({ state }: { state: string }) {
  const before = state.startsWith("before");
  useBefore(before);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--basalt-space-6)", minHeight: 560 }}>
      <style>{BEFORE}</style>
      <p style={label}>{before ? "Before (main): a Select's list had no maximum, so a long option widened it to the window" : "This build: a 200px field's list grows to 320; a long option is cut and read on its plate"}</p>
      <div style={{ width: 200 }}>
        <Select aria-label="Sailing" defaultOpen modal={false} options={[{ value: "a", label: "Brodick, 07:00" }, { value: "b", label: FERRY }, { value: "c", label: "Lochranza, 08:15" }]} />
      </div>
    </div>
  );
}

// ---- a plain Select's value (the decider's answer 1) ----

const REGION = "Production environment for the European Union region";

function Face({ state }: { state: string }) {
  const before = state.startsWith("before");
  useBefore(before);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--basalt-space-6)", minHeight: 300 }}>
      <style>{BEFORE}</style>
      <p style={label}>{before ? "Before (main): a long plain value wrapped inside the field's fixed height and ran out of it (the prefixed row's own overrun on main is measured in the decider's evidence, not redrawn here)" : "This build: one line with an ellipsis, read whole on the text plate from the trigger; a value that fits moves 0px; two fields in a 1fr row at 342 hold 165 and 165"}</p>
      <div style={{ width: 240 }}>
        <Select aria-label="Region" defaultValue="eu" options={[{ value: "eu", label: REGION }, { value: "us", label: "Staging" }]} />
      </div>
      <div style={{ width: 342, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Select aria-label="Region" defaultValue="eu" options={[{ value: "eu", label: REGION }]} />
        <Select aria-label="Stage" defaultValue="s" options={[{ value: "s", label: "Staging" }]} />
      </div>
      <div style={{ width: 342, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Select aria-label="Region" valuePrefix="Go to" defaultValue="eu" options={[{ value: "eu", label: REGION }]} />
        <Select aria-label="Stage" defaultValue="s" options={[{ value: "s", label: "Staging" }]} />
      </div>
      {/* A value that fits: the same pixels before and after. */}
      <div style={{ width: 240 }}><Select aria-label="Port" defaultValue="g" options={[{ value: "g", label: "Brodick gjpqy" }]} /></div>
    </div>
  );
}

// ---- notification entries: the entry itself, raised (the decider's answer 2) ----

const SAILING = "The 07:00 from Ardrossan is held at the pier for a late freight lorry, departure about 07:25";
const DETAIL = "Vehicles booked ahead keep their places; foot passengers board at the terminal's second gate";

/** A page list whose expanded group sits on the window's bottom edge (16px above it): its plate has no room below its top, so the entry wraps in place. */
function BottomGroup() {
  const spacer = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const row = document.querySelector(".basalt-notification[data-group]");
    if (spacer.current && row) spacer.current.style.height = `${Math.max(0, window.innerHeight - 16 - row.getBoundingClientRect().bottom)}px`;
  }, []);
  return (
    <div>
      <p style={label}>A group on the window's bottom edge: no room for its plate below it, so it wraps in place; its count, caret, time and first line stay on their pixels</p>
      <div ref={spacer} />
      <div style={{ maxWidth: 360 }}>
        <NotificationList
          entries={[
            { id: "seeds", title: "Seed swap moved to the community hall", time: "1h" },
            { id: "group", title: SAILING, time: "3h", entries: [{ id: "g1", title: "Brodick, 08:15", time: "3h" }, { id: "g2", title: "Lochranza, 09:30", time: "3h" }, { id: "g3", title: "Tarbert, 10:05", time: "3h" }] },
          ]}
        />
      </div>
    </div>
  );
}

function Entries({ state }: { state: string }) {
  if (state === "entry-bottom-group") return <BottomGroup />;
  const kind = state.includes("title") ? "title" : state.includes("line") ? "line" : "both";
  const title = kind === "line" ? "The 07:00 is held" : SAILING;
  const line = kind === "title" ? "Gate two" : DETAIL;
  return (
    <div style={{ minHeight: 560, display: "flex", justifyContent: "flex-end" }}>
      <p style={{ ...label, marginInlineEnd: "auto" }}>{kind === "title" ? "A cut title: the entry raised, the title wrapping, its line still showing" : kind === "line" ? "A cut line: the title stays whole on its pixels, the line whole under it" : "Both cut: one plate, title then line, the time on its pixel"}</p>
      <NotificationCenter
        defaultOpen
        entries={[
          { id: "held", title, description: line, time: "2m", unread: true, direct: true, status: "warning" },
          { id: "seeds", title: "Seed swap moved to the community hall, the first Saturday of each month", description: "Bring labelled packets", time: "1h", current: true },
          { id: "group", title: "Sailing times changed for the winter timetable", time: "3h", entries: [{ id: "g1", title: "Brodick, 08:15", time: "3h" }, { id: "g2", title: "Lochranza, 09:30", time: "3h" }] },
        ]}
      />
    </div>
  );
}

// ---- the popup's 8px edge ----

function Edge({ state }: { state: string }) {
  const before = state === "before";
  const [gap, setGap] = React.useState<string>("measuring");
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const menu = document.querySelector<HTMLElement>(".basalt-menu");
      if (menu) setGap(`${Math.round(document.documentElement.clientWidth - menu.getBoundingClientRect().right)}px from the window's edge`);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state]);
  return (
    <div style={{ minHeight: 320, position: "relative" }}>
      <p style={label}>{before ? "Before (main): Base UI's default collision padding, 5px (off the spacing scale)" : "This build: space-2, 8px, on every Basalt positioner and in the skill's placer"} · <span data-wt-movement="">{gap}</span></p>
      {/* The opener sits flush with the window's edge and the menu is centred under it, so neither alignment fits and the placer pushes it in. */}
      <div style={{ position: "fixed", right: 0, top: 120 }}>
        <Menu defaultOpen modal={false}>
          <MenuTrigger render={<Button>Timetable</Button>} />
          <MenuContent align="center" collisionPadding={before ? 5 : undefined}>
            <MenuItem>Brodick, 07:00</MenuItem>
            <MenuItem>Lochranza, 08:15</MenuItem>
            <MenuItem>Claonaig, 09:30</MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </div>
  );
}

// ---- a keyboard-opened menu closing ----

function Keys({ state }: { state: string }) {
  const before = state.includes("before");
  useBefore(before);
  const esc = state.includes("esc");
  return (
    <div style={{ minHeight: 300 }}>
      <style>{BEFORE}</style>
      <p style={label}>
        {esc
          ? before ? "Before (main): opened with Enter, closed with Esc: 50ms into the 112.5ms exit, still fading" : "This build: opened with Enter, closed with Esc: no transition, gone at once"
          : before ? "Before (main): opened with Enter, closed by a press outside: 50ms into the exit" : "This build: opened with Enter, closed by a press outside: the pointer's close eases out, 50ms in"}
      </p>
      <Menu modal={false}>
        <MenuTrigger data-wt-trigger="" render={<Button>Seed library</Button>} />
        <MenuContent>
          <MenuItem>Borrow a packet</MenuItem>
          <MenuItem>Return seeds</MenuItem>
          <MenuItem>Next swap</MenuItem>
        </MenuContent>
      </Menu>
    </div>
  );
}

// ---- a sheet's scrim ----

function Scrim({ state }: { state: string }) {
  const before = state.includes("before");
  useBefore(before);
  return (
    <div style={{ minHeight: 300 }}>
      <style>{BEFORE}</style>
      <p style={label}>{before ? "Before (main): 100ms in, the scrim (200ms) is ahead of the panel (300ms)" : state.includes("scrim") ? "This build: 100ms in, the scrim and the panel on one 300ms clock" : "A right sheet: open it"}</p>
      <Sheet>
        <SheetTrigger data-wt-open="" render={<Button>Open the 07:00 sailing</Button>} />
        <SheetContent side="right">
          <SheetHeader closeLabel="Close"><DialogTitle>Brodick, 07:00</DialogTitle></SheetHeader>
          <SheetBody><p style={{ margin: 0 }}>Vehicles booked ahead; foot passengers at the terminal.</p></SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---- the skill: a cut row's plate from the keys ----

/** The review page's theme, followed as it changes (the frame is built with it). */
function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function SkillRows({ state }: { state: string }) {
  const theme = useRootTheme();
  const source = React.useMemo(() => (__SKILL_PAGES__["89-rows"] ?? "").replace("__THEME__", theme), [theme, state]);
  return (
    <div>
      <p style={label}>The HTML skill: the menu opened by a key, the arrow resting on a cut row; after 600ms with no further key its plate opens (the lit row's fill, its words whole)</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round89-skill.mjs); the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's popup rows" srcDoc={source} style={{ width: "100%", height: 420, border: 0, display: "block" }} />
    </div>
  );
}

function Combos() {
  return (
    <div style={{ minHeight: 420 }}>
      <p style={label}>A Combobox: its list grows to the wider of its field and 320; a cut option opens on its plate after 600ms of pointer or key rest</p>
      <div style={{ width: 240 }}>
        <Combobox aria-label="Seed" defaultOpen options={[{ value: "a", label: "Bean, Cherokee Trail of Tears" }, { value: "b", label: SEED }, { value: "c", label: "Kale, Red Russian" }]} />
      </div>
    </div>
  );
}

export const ROUND_89: Round = {
  id: "89",
  title: "Micro-details m4: popups, their placement, their motion and their rows",
  reviewed: false,
  summary:
    "The council's m4 decision (DECISIONS 405 and 409), built in React and the HTML skill. A key that opens or closes an anchored popup runs no transition; a pointer keeps the shipped motion. Every popup is placed 8px inside what is seen, on its own axis, never taller than its room. A plain menu and a select list stop at 320 with cut labels, and a cut row opens whole on the row plate after 600ms of pointer or key rest. Rows grow with their text and keep their touch floor. A sheet's scrim arrives with its panel. Each change to a shipped part's pixels leads with before and after.",
  steps: [
    {
      id: "cap",
      name: "Before and after: the width cap and the cut row's plate",
      intro: "A plain menu is content-sized up to size-popover-max (320), never wider than the room; a one-line label is one line with an ellipsis, and its whole text opens on the row plate: the row raised to level 3, every seat and the title's first line on their pixels, the rest wrapping below.",
      decisions: [
        "The plate keeps the row's state: on the lit row its fill and primary ink; in forced colours the lit row's Highlight with HighlightText, the rim CanvasText, so the plate never covers the only mark of where the keys are.",
        "A group heading wraps in place and is never cut: it is not a control and gets no plate.",
        "\"Before\" puts main's rules back in a review layer: no cap, no ellipsis, no plate.",
        NOT_REVIEWED,
      ],
      tryIt: ["Rest the pointer on the long row for 600ms, then move onto the plate: it stays.", "Arrow to the long row and wait: its plate opens; Esc closes only the plate, a second Esc the menu."],
      states: ["before-lit", "before-forced-colours-lit", "plate", "plate-forced-colours"],
      widths: [1440, 390],
      height: 640,
      demo: ({ state }) => <Rows state={state} />,
    },
    {
      id: "select",
      name: "Before and after: a Select's list",
      intro: "A Select's and a Combobox's list is at least its field's width and at most the wider of its field and 320, inside the room.",
      decisions: ["A 480px field's list matches the field; a 200px field's grows to 320.", NOT_REVIEWED],
      tryIt: ["Open the list and rest on the long sailing."],
      states: ["before", "plate"],
      widths: [1440, 390],
      height: 640,
      demo: ({ state }) => <Lists state={state} />,
    },
    {
      id: "combobox",
      name: "A Combobox's cut option",
      intro: "The list's width follows the field's rule, and a cut option is read on its plate; typing restarts the wait and a filtered list ends the grace.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Type \"Br\" and arrow to the tomato: its plate opens after 600ms with no further key."],
      states: ["plate"],
      widths: [1440, 390],
      height: 560,
      demo: () => <Combos />,
    },
    {
      id: "face",
      name: "Before and after: a plain Select's value",
      intro: "A Select's value longer than its field is one line with an ellipsis and opens whole on the text plate from the trigger (after the hover wait, at once on keyboard focus).",
      decisions: [
        "The decider's answer 1: a one-line clamp that still wraps for sizing. A value that fits moves 0px at every size, compact and on touch; no tail is clipped; two fields in a 1fr row at 342 hold 165 and 165, a prefixed one too.",
        "\"Before\" puts main's value back in a review layer: it wrapped inside the 32px field and ran out of it.",
        NOT_REVIEWED,
      ],
      tryIt: ["Rest the pointer on the long field, or Tab to it."],
      states: ["before", "plate"],
      widths: [1440, 390],
      height: 420,
      demo: ({ state }) => <Face state={state} />,
    },
    {
      id: "entries",
      name: "Notification entries: the entry itself, raised",
      intro: "An entry whose title or line is cut opens as the entry itself on the row plate, drawn as wrap draws it: the title wraps in its column, the line whole under it, and the dot, its direct ring, the status mark, \"×N\", the caret and the time stay on their pixels.",
      decisions: [
        "The decider's answer 2 (one row plate per entry), which Astra, Neon and Muse agreed; it replaces the decision's text plates on the title and the line.",
        "One controller for the list: the grace carries between entries and one plate is open. In the bell the keys wait 600ms; in a page list focus opens it at once.",
        "Forced colours: the pointer's plate is Highlight over an opaque Canvas; the keys' with the pointer elsewhere is Canvas with the ring; both, Highlight with the ring.",
        "Fix pass 2 (Astra's re-review): the plate never moves off its entry. A group on the window's bottom edge has no room below it, so it wraps in place with every seat on its pixel (entry-bottom-group).",
        NOT_REVIEWED,
      ],
      tryIt: ["Rest the pointer on the first entry, then move to the group's entry: its plate is there at once.", "Tab to an entry and wait."],
      states: ["entry-title", "entry-line", "entry-both", "entry-pointer-forced-colours", "entry-keys-forced-colours", "entry-both-forced-colours", "entry-bottom-group"],
      widths: [1440, 390],
      height: 640,
      demo: ({ state }) => <Entries state={state} />,
    },
    {
      id: "edge",
      name: "Before and after: the popup's 8px edge",
      intro: "Every Basalt positioner keeps 8px (space-2) from the edges of what is seen (the visual viewport); a value an app or a part passes stays.",
      decisions: ["Base UI's default 5 was off the scale; the skill had copied it.", "A popup may cover the sticky header and the tab bar: chrome is not a wall.", NOT_REVIEWED],
      tryIt: ["Narrow the window: the menu holds 8px from its edge."],
      states: ["before", "after"],
      widths: [1440, 390],
      height: 400,
      demo: ({ state }) => <Edge state={state} />,
    },
    {
      id: "keys",
      name: "Before and after: a keyboard-opened menu closing",
      intro: "The input that causes a transition decides it: a key opens and closes with none; a pointer, a touch or an app's own open keeps the motion. Each transition is judged on its own.",
      decisions: [
        "A menu opened with Enter and closed by a press outside eases out; one opened by a press and closed with Esc is gone at once.",
        "The mark is an internal data-input=\"key\" on the shell, written in the same frame as the starting or ending state and cleared once an open has painted.",
        NOT_REVIEWED,
      ],
      tryIt: ["Focus the button, press Enter, then Esc.", "Press Enter, then click elsewhere."],
      states: ["keys-esc-before", "keys-esc-after", "keys-outside-after"],
      widths: [1440, 390],
      height: 400,
      demo: ({ state }) => <Keys state={state} />,
    },
    {
      id: "sheet",
      name: "Before and after: a sheet's scrim entry",
      intro: "A modal surface and its scrim run one clock: a side or bottom sheet's scrim now enters over the panel's 300ms, as the top sheet's already did.",
      decisions: ["Exit (225ms together), reduced motion (100ms and 75ms), the swipe, Dialog and the command menu are unchanged.", NOT_REVIEWED],
      tryIt: ["Open the sheet and watch the scrim arrive with the panel."],
      states: ["scrim-before", "scrim-after"],
      widths: [1440, 390],
      height: 640,
      demo: ({ state }) => <Scrim state={state} />,
    },
    {
      id: "skill",
      name: "The HTML skill: a cut row's plate from the keys",
      intro: "The skill's menu, combobox, checklist, palette and command list share the row plate (the peek module's _.peekRows); rows are cut only once its script has run.",
      decisions: ["The five popup modules now require the peek module; their caps rose, with the measured bytes, in modules.json.", NOT_REVIEWED],
      tryIt: ["Press ArrowDown in the frame's menu and wait."],
      states: ["plate"],
      widths: [1440, 390],
      height: 480,
      demo: ({ state }) => <SkillRows state={state} />,
    },
  ],
};
