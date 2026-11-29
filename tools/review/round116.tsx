// Round 116: the look port, batch O3, display (.review/council/shadcn-looks/decision.md: Aspect Ratio, Avatar, Item accepted, Empty amended; DECISIONS 492,
// 497, 498, 500). FramedArt at any ratio with any child, Avatar presence and AvatarGroup, EmptyState's tile, Item. "Before" is Basalt as shipped: the named
// aspects only, avatars side by side, the 24 glyph with no tile, a PanelList in a card. Hover and focus are held by the harness (`data-wt-force`). Built by
// Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). The data is synthetic.

import * as React from "react";

import {
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  Card,
  CardContent,
  DownloadGlyph,
  EmptyState,
  FramedArt,
  Icon,
  IconButton,
  Item,
  MoreGlyph,
  PanelList,
  PanelRow,
  PlayGlyph,
  PlusGlyph,
  SearchGlyph,
  SettingsGlyph,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by the look-port council (Neon and Opus drafted, Astra checked, Fable decided) with the owner's thumbs up on the port (DECISIONS 492, 497, 498, 500). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-8) var(--basalt-space-6)", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", maxWidth: 1180 };
const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--basalt-space-3)" };
const stack: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-3)", minWidth: 0 };
const quiet: React.CSSProperties = { color: "var(--basalt-text-secondary)", fontSize: "var(--basalt-text-sm-size)", lineHeight: "var(--basalt-text-sm-line-height)" };
const force = (kind: "focus" | "hover") => ({ "data-wt-force": kind }) as Record<string, string>;
const PEOPLE = ["Rosa Delgado", "Theo Park", "Imani Brooks", "Lena Ward", "Omar Haddad", "June Okafor", "Sam Rivera"];

function Cell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <p style={label}>{title}</p>
      {children}
    </div>
  );
}

function Bike({ label: name, fill }: { label: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" style={fill ? { width: "100%", height: "100%" } : undefined} role={name ? "img" : undefined} aria-label={name || undefined} aria-hidden={name ? undefined : true}>
      <rect width="160" height="90" fill="var(--basalt-art-field)" />
      <g fill="none" stroke="var(--basalt-art-tone-3)" strokeWidth="1.5">
        <circle cx="46" cy="58" r="20" />
        <circle cx="114" cy="58" r="20" />
        <path d="M46 58 L72 32 L104 32 L114 58 M72 32 L84 58 L104 32 M84 58 L46 58" />
      </g>
    </svg>
  );
}

function MapArt() {
  return (
    <svg viewBox="0 0 210 90" role="img" aria-label="A street map around the shop">
      <rect width="210" height="90" fill="var(--basalt-art-field)" />
      <g fill="none" stroke="var(--basalt-art-tone-3)" strokeWidth="1.5">
        <path d="M0 58 C60 50 120 66 210 40" />
        <path d="M86 0 L104 90" />
        <path d="M0 20 L210 26 M0 82 L210 74 M30 0 L40 90 M160 0 L150 90" strokeOpacity="0.5" />
      </g>
      <circle cx="100" cy="58" r="4" fill="var(--basalt-art-tone-4)" />
    </svg>
  );
}

function Aspect({ state }: { state: string }) {
  const before = state.startsWith("before");
  return (
    <div style={grid}>
      <Cell title={before ? "Wide (16:9), the nearest named aspect" : "ratio=\"21 / 9\""}>
        {before ? <FramedArt aspect="wide" art={<MapArt />} alt="A street map around the shop" caption="A map at 16 by 9" /> : <FramedArt ratio="21 / 9" art={<MapArt />} alt="A street map around the shop" caption="Any ratio: a map at 21 by 9" />}
      </Cell>
      <Cell title={before ? "Square, drawn art only (hidden, so no control inside)" : "ratio=\"4 / 5\" with a child of its own"}>
        <div style={{ maxWidth: 280 }}>
          {before ? (
            <FramedArt aspect="square" art={<Bike label="" />} caption="A video frame, square" />
          ) : (
            <FramedArt ratio="4 / 5" caption="A video frame at 4 by 5">
              <div style={{ position: "relative", display: "grid", placeItems: "center" }}>
                <div style={{ position: "absolute", inset: 0, display: "grid" }}><Bike label="" fill /></div>
                <IconButton icon={PlayGlyph} label="Play the fitting video" variant="secondary" size="xl" {...(state.endsWith("focus") ? force("focus") : {})} />
              </div>
            </FramedArt>
          )}
        </div>
      </Cell>
    </div>
  );
}

function Person({ name, presence, before }: { name: string; presence: { status: "success" | "warning" | "danger" | "neutral"; label: string }; before: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--basalt-space-2-5)", marginInlineEnd: "var(--basalt-space-4)" }}>
      {before ? <Avatar size={40} name={name} /> : <Avatar size={40} name={name} presence={presence} />}
      <span style={{ display: "grid", fontSize: "var(--basalt-text-sm-size)", lineHeight: "var(--basalt-text-sm-line-height)" }}>
        <span>{name}</span>
        <span style={quiet} aria-hidden={before ? undefined : true}>{presence.label}</span>
      </span>
    </span>
  );
}

function Avatars({ state }: { state: string }) {
  const before = state.startsWith("before");
  const people = (n: number, size: 24 | 32 | 40 | 48) => PEOPLE.slice(0, n).map((p) => <Avatar key={p} size={size} name={p} />);
  return (
    <div style={grid}>
      <Cell title={before ? "Four of seven, side by side" : "AvatarGroup max={4} of 7, at 32"}>
        <div style={row}>
          {before ? <div role="group" aria-label="On the bench today: 7 people" style={{ display: "inline-flex", gap: "var(--basalt-space-1)" }}>{people(4, 32)}</div> : <AvatarGroup label="On the bench today: 7 people" max={4}>{people(7, 32)}</AvatarGroup>}
          <span style={quiet}>Seven people on the bench today</span>
        </div>
      </Cell>
      <Cell title={before ? "Three, at 40" : "AvatarGroup at 24, 40 and 48"}>
        <div style={stack}>
          {before ? (
            <div style={{ display: "inline-flex", gap: "var(--basalt-space-1)" }}>{people(3, 40)}</div>
          ) : (
            <>
              <AvatarGroup label="Watchers: 5 people" size={24} max={3}>{people(5, 24)}</AvatarGroup>
              <AvatarGroup label="Reviewers: 3 people" size={40}>{people(3, 40)}</AvatarGroup>
              <AvatarGroup label="Owners: 6 people" size={48} max={3}>{people(6, 48)}</AvatarGroup>
            </>
          )}
        </div>
      </Cell>
      <Cell title={before ? "Presence in words only" : "Presence: the dot, with its words"}>
        <div style={row}>
          <Person before={before} name="Rosa Delgado" presence={{ status: "success", label: "In the shop" }} />
          <Person before={before} name="Theo Park" presence={{ status: "warning", label: "Away" }} />
          <Person before={before} name="Imani Brooks" presence={{ status: "neutral", label: "Off today" }} />
        </div>
      </Cell>
      <Cell title={before ? "In a card" : "In a card: the cut is the card's surface"}>
        <Card><CardContent>
          <div style={row}>
            {before ? <div style={{ display: "inline-flex", gap: "var(--basalt-space-1)" }}>{people(4, 32)}</div> : <AvatarGroup label="Assigned: 9 people" max={4}>{people(7, 32)}<Avatar name="Ada Moss" /><Avatar name="Kai Lund" /></AvatarGroup>}
            <Person before={before} name="Rosa Delgado" presence={{ status: "success", label: "In the shop" }} />
          </div>
        </CardContent></Card>
      </Cell>
    </div>
  );
}

/** The empty state as shipped: the 24 glyph with no tile, space-2 under it. */
function OldEmpty({ title, description, icon, actions }: { title: string; description: string; icon: typeof SearchGlyph; actions: React.ReactNode }) {
  return (
    <section className="basalt-empty-state" aria-label={title}>
      <span style={{ display: "inline-flex", marginBottom: "var(--basalt-space-2)" }}><Icon icon={icon} size={24} className="basalt-empty-state-icon" /></span>
      <h2 className="basalt-empty-state-title">{title}</h2>
      <p className="basalt-empty-state-description">{description}</p>
      <div className="basalt-empty-state-actions">{actions}</div>
    </section>
  );
}

function Empties({ state }: { state: string }) {
  const before = state.startsWith("before");
  const E = before ? OldEmpty : EmptyState;
  return (
    <div style={grid}>
      <Cell title="In a card (level 1)">
        <Card><CardContent>
          <E icon={PlusGlyph} title="No jobs yet" description="Check in a bike to start its first job." actions={<Button variant="primary" icon={PlusGlyph}>Check in a bike</Button>} />
        </CardContent></Card>
      </Cell>
      <Cell title="On the page (level 0)">
        <E icon={SearchGlyph} title="No jobs match “tandem”" description="Try a job number or the owner's name." actions={<Button>Clear search</Button>} />
      </Cell>
    </div>
  );
}

function Items({ state }: { state: string }) {
  const before = state.startsWith("before");
  if (before) {
    return (
      <div style={grid}>
        <Cell title="Today: a PanelList in a card">
          <Card>
            <PanelList aria-label="Account">
              <PanelRow title="Your card on file expires in December" description="Update it before the Jan 1 renewal." interactive={false} leading={<Icon icon={SettingsGlyph} size={16} />} actions={<Button size="sm">Update card</Button>} />
              <PanelRow title="Rosa Delgado" description="Bench lead · 4 jobs open" leading={<Avatar size={32} name="Rosa Delgado" />} trailing={<Badge>Lead</Badge>} href="#" />
              <PanelRow title="Booking page" description="ridgeway-cycles.example/book" href="#" />
            </PanelList>
          </Card>
        </Cell>
      </div>
    );
  }
  return (
    <div style={grid}>
      <Cell title="Outline, muted and linked">
        <div style={stack}>
          <Item icon={SettingsGlyph} title="Your card on file expires in December" description="Update it before the Jan 1 renewal." actions={<Button size="sm">Update card</Button>} />
          <Item variant="muted" media={<Avatar size={32} name="Rosa Delgado" />} title="Rosa Delgado" description="Bench lead · 4 jobs open" actions={<IconButton size="sm" icon={MoreGlyph} label="Actions for Rosa Delgado" />} />
          <Item href="#" icon={DownloadGlyph} title="Booking page" description="ridgeway-cycles.example/book" />
        </div>
      </Cell>
      <Cell title="Linked: hover, then focus">
        <div style={stack}>
          <Item href="#" icon={DownloadGlyph} title="Booking page" description="Hover: the wash over its fill" {...force("hover")} />
          <Item href="#" variant="muted" media={<Avatar size={32} name="Theo Park" />} title="Theo Park" description="Focus: the ring at +2" {...force("focus")} />
        </div>
      </Cell>
      <Cell title="In a card (the item is level 2)">
        <Card><CardContent>
          <div style={stack}>
            <Item icon={SettingsGlyph} title="Two-factor sign-in" description="Ask for a code at each new device." actions={<Button size="sm">Turn on</Button>} />
            <Item variant="muted" title="Export every job" description="A CSV of the last 12 months." actions={<Button size="sm" icon={DownloadGlyph}>Export</Button>} />
          </div>
        </CardContent></Card>
      </Cell>
    </div>
  );
}

function All({ state }: { state: string }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--basalt-space-8)" }}>
      <Avatars state={state} />
      <Empties state={state} />
      <Items state={state} />
    </div>
  );
}

export const ROUND_116: Round = {
  id: "116",
  title: "Look port O3: display (FramedArt ratio, Avatar presence and AvatarGroup, EmptyState's tile, Item)",
  reviewed: false,
  summary:
    "FramedArt takes any ratio and any child in the same frame. Avatar takes a presence dot with its words; AvatarGroup overlaps avatars, each cut out of the one before by a size-cut ring in the ground, and ends in a \"+N\" circle. EmptyState's icon sits on a 40 tile in secondary ink. Item is a PanelRow's shape standing alone: outline, muted and linked. Before is Basalt as shipped.",
  steps: [
    {
      id: "aspect",
      name: "FramedArt: any ratio, any child",
      intro: "A map at 21:9 and a video frame at 4:5 holding a real control. Before: the nearest named aspects, and drawn art that the frame hides, so it can hold no control.",
      decisions: ["The frame stays the shipped one: the rim, radius 12, the placeholder while it loads.", "A child speaks for itself: never hidden, never named as one image.", NOT_REVIEWED],
      tryIt: ["Tab to the play button inside the frame."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <Aspect state={state} />,
    },
    {
      id: "avatars",
      name: "Avatar presence and AvatarGroup",
      intro: "Overlap is space-1-5 at 24 and 32 and space-2 at 40 and 48; each avatar is cut out by a size-cut ring in its ground (the card's surface in a card). Past max, a \"+N\" circle on the level plate. The presence dot is size-dot plus size-cut in its status colour, always beside its words.",
      decisions: ["Presence always has its word (Astra): the words join the avatar's name and show beside it.", "The +N is hidden from assistive technology; the group's name holds the full count.", NOT_REVIEWED],
      tryIt: ["Read the group with a screen reader: one name with the count, then the avatars drawn."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <Avatars state={state} />,
    },
    {
      id: "empty",
      name: "EmptyState: the icon's tile",
      intro: "A 40 tile, padded space-2-5 so the glyph is 20, radius 8, the level plate with the hairline inside its edge; the glyph in secondary ink (amended from the study's primary). Title, description, actions and spacing as shipped.",
      decisions: ["Empty: amended, the tile's glyph is secondary (Astra item 5).", NOT_REVIEWED],
      tryIt: ["Compare the tile in the card (plate 1) with the one on the page (plate 0)."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <Empties state={state} />,
    },
    {
      id: "item",
      name: "Item",
      intro: "Padded space-3 by space-4. Outline is an in-flow panel (its level, the rim, radius 12); muted is the level plate with no edge. Media is an Avatar or a 32 tile with a 16 glyph. Under 480 of its width an action is a line of its own under the words. A linked item ends in the chevron, takes the hover wash over its fill and the ring at +2.",
      decisions: ["PanelList and PanelRow are unchanged inside lists.", NOT_REVIEWED],
      tryIt: ["Hover and tab to the linked item.", "Narrow the window: the actions drop under the words."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <Items state={state} />,
    },
    {
      id: "modes",
      name: "Forced colours and more contrast",
      intro: "Forced colours: the presence dot is a CanvasText disc cut by Canvas, the +N keeps a CanvasText edge, both Item forms draw a CanvasText edge; the words carry presence. More contrast: the rim and the hairlines step to the input boundary through their aliases.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast and look at the tiles and the item's rim."],
      states: ["forced-colours", "more-contrast", "before-forced-colours", "before-more-contrast"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <All state={state} />,
    },
  ],
};
