// Round 113: the look port, batch O2, joined controls (.review/council/shadcn-looks/decision.md: rules 2 and 5, the seam on a primary pair; DECISIONS 492,
// 497, 498, 500). ButtonGroup (a pager, a field and its button, a split button) and ToggleGroup (a strip of ghost toggles in a Toolbar). "Before" is
// Basalt as shipped: the same controls in a row with space between, as an app lays out a Toolbar today (it draws nothing). Focus and hover are held by the
// harness (`data-wt-force`). Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). The data is synthetic.

import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { CopyIcon } from "@phosphor-icons/react/dist/csr/Copy";
import { TextAlignCenterIcon } from "@phosphor-icons/react/dist/csr/TextAlignCenter";
import { TextAlignLeftIcon } from "@phosphor-icons/react/dist/csr/TextAlignLeft";
import { TextBIcon } from "@phosphor-icons/react/dist/csr/TextB";
import { TextItalicIcon } from "@phosphor-icons/react/dist/csr/TextItalic";
import { TextStrikethroughIcon } from "@phosphor-icons/react/dist/csr/TextStrikethrough";
import { TextUnderlineIcon } from "@phosphor-icons/react/dist/csr/TextUnderline";
import * as React from "react";

import {
  Button,
  ButtonGroup,
  ChevronDownGlyph,
  ChevronLeftGlyph,
  ChevronRightGlyph,
  IconButton,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  ToggleGroup,
  Toolbar,
  ToolbarButton,
  ToolbarIconButton,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by the look-port council (Neon and Opus drafted, Astra checked, Fable decided) with the owner's thumbs up on the port (DECISIONS 492, 497, 498, 500). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-8) var(--basalt-space-6)", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", maxWidth: 1180 };
/** Today: the members side by side, as an app spaces a Toolbar's controls. */
const apart: React.CSSProperties = { display: "inline-flex", gap: "var(--basalt-space-2)", alignItems: "center" };
const force = (kind: "focus" | "hover") => ({ "data-wt-force": kind }) as Record<string, string>;

function Cell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <p style={label}>{title}</p>
      {children}
    </div>
  );
}

/** A joined group after this PR, or the same members apart (before). */
function Group({ before, name, width, children }: { before: boolean; name: string; width?: number; children: React.ReactNode }) {
  return before ? <div role="group" aria-label={name} style={{ ...apart, width }}>{children}</div> : <ButtonGroup aria-label={name} style={{ width }}>{children}</ButtonGroup>;
}

function Split({ variant, focus }: { variant: "primary" | "secondary"; focus?: "main" | "more" }) {
  return (
    <>
      <Button variant={variant} {...(focus === "main" ? force("focus") : {})}>Deploy</Button>
      <Menu>
        <MenuTrigger render={<IconButton variant={variant} icon={ChevronDownGlyph} label="More deploy options" {...(focus === "more" ? force("focus") : {})} />} />
        <MenuContent>
          <MenuItem>Deploy to staging</MenuItem>
          <MenuItem>Deploy without cache</MenuItem>
        </MenuContent>
      </Menu>
    </>
  );
}

function Groups({ state }: { state: string }) {
  const before = state.startsWith("before");
  return (
    <div style={grid}>
      <Cell title="Pager, secondary">
        <Group before={before} name="Pages">
          <IconButton variant="secondary" icon={ChevronLeftGlyph} label="Previous" />
          <IconButton variant="secondary" icon={ChevronRightGlyph} label="Next" />
        </Group>
      </Cell>
      <Cell title="Secondary, with words">
        <Group before={before} name="Clipboard">
          <Button icon={CopyIcon}>Copy</Button>
          <Button>Paste</Button>
          <Button icon={ArrowClockwiseIcon}>Redo</Button>
        </Group>
      </Cell>
      <Cell title="Outline">
        <Group before={before} name="Range">
          <Button variant="outline">Day</Button>
          <Button variant="outline">Week</Button>
          <Button variant="outline">Month</Button>
        </Group>
      </Cell>
      <Cell title="Ghost">
        <Group before={before} name="Pages">
          <IconButton icon={ChevronLeftGlyph} label="Previous" />
          <IconButton icon={ChevronRightGlyph} label="Next" />
        </Group>
      </Cell>
      <Cell title="Split button, primary">
        <Group before={before} name="Deploy"><Split variant="primary" /></Group>
      </Cell>
      <Cell title="Split button, secondary">
        <Group before={before} name="Deploy"><Split variant="secondary" /></Group>
      </Cell>
      <Cell title="A field and its button">
        <Group before={before} name="Invite" width={320}>
          <Input aria-label="Email" placeholder="name@example.com" style={before ? { flex: 1 } : undefined} />
          <Button variant="outline">Invite</Button>
        </Group>
      </Cell>
      <Cell title="Large, secondary (radius 8 at 36)">
        <Group before={before} name="Pages">
          <Button size="lg" icon={ChevronLeftGlyph}>Previous</Button>
          <Button size="lg" iconEnd={ChevronRightGlyph}>Next</Button>
        </Group>
      </Cell>
    </div>
  );
}

function Rings({ state }: { state: string }) {
  const before = state.startsWith("before");
  return (
    <div style={grid}>
      <Cell title={before ? "Primary, focused: today's ring at +2" : "Primary split, the arrow focused: the doubled ring at −2"}>
        <Group before={before} name="Deploy"><Split variant="primary" focus="more" /></Group>
      </Cell>
      <Cell title={before ? "Primary, focused" : "Primary split, the action focused"}>
        <Group before={before} name="Deploy"><Split variant="primary" focus="main" /></Group>
      </Cell>
      <Cell title={before ? "Secondary, focused" : "Secondary pager, Next focused: the ring at −2"}>
        <Group before={before} name="Pages">
          <IconButton variant="secondary" icon={ChevronLeftGlyph} label="Previous" />
          <IconButton variant="secondary" icon={ChevronRightGlyph} label="Next" {...force("focus")} />
        </Group>
      </Cell>
      <Cell title={before ? "Outline, Week hovered" : "Outline, Week hovered: raised, its edge drawn whole"}>
        <Group before={before} name="Range">
          <Button variant="outline">Day</Button>
          <Button variant="outline" {...force("hover")}>Week</Button>
          <Button variant="outline">Month</Button>
        </Group>
      </Cell>
      <Cell title={before ? "A field, focused" : "A field and its button, the field focused"}>
        <Group before={before} name="Invite" width={320}>
          <Input aria-label="Email" defaultValue="dana@example.com" style={before ? { flex: 1 } : undefined} {...force("focus")} />
          <Button variant="outline">Invite</Button>
        </Group>
      </Cell>
    </div>
  );
}

function Strip({ before, children }: { before: boolean; children: React.ReactNode }) {
  return before ? <Toolbar aria-label="Text style" style={apart}>{children}</Toolbar> : <ToggleGroup aria-label="Text style">{children}</ToggleGroup>;
}

function Toggles({ state }: { state: string }) {
  const before = state.startsWith("before");
  const [on, set] = React.useState<Record<string, boolean>>({ bold: true, italic: false, underline: true, strike: false, left: true, center: false });
  const flip = (k: string) => () => set((s) => ({ ...s, [k]: !s[k] }));
  return (
    <div style={grid}>
      <Cell title="Icon toggles: Bold and Underline on">
        <Strip before={before}>
          <ToolbarIconButton variant="ghost" icon={TextBIcon} label="Bold" pressed={on.bold} onClick={flip("bold")} />
          <ToolbarIconButton variant="ghost" icon={TextItalicIcon} label="Italic" pressed={on.italic} onClick={flip("italic")} />
          <ToolbarIconButton variant="ghost" icon={TextUnderlineIcon} label="Underline" pressed={on.underline} onClick={flip("underline")} />
          <ToolbarIconButton variant="ghost" icon={TextStrikethroughIcon} label="Strikethrough" pressed={on.strike} onClick={flip("strike")} />
        </Strip>
      </Cell>
      <Cell title="Text toggles: the reserved 16 seat, Left on">
        <Strip before={before}>
          <ToolbarButton variant="ghost" icon={TextAlignLeftIcon} pressed={on.left} onClick={flip("left")}>Left</ToolbarButton>
          <ToolbarButton variant="ghost" icon={TextAlignCenterIcon} pressed={on.center} onClick={flip("center")}>Center</ToolbarButton>
        </Strip>
      </Cell>
      <Cell title="Italic focused, Bold hovered">
        <Strip before={before}>
          <ToolbarIconButton variant="ghost" icon={TextBIcon} label="Bold" pressed={on.bold} onClick={flip("bold")} {...force("hover")} />
          <ToolbarIconButton variant="ghost" icon={TextItalicIcon} label="Italic" pressed={on.italic} onClick={flip("italic")} {...force("focus")} />
          <ToolbarIconButton variant="ghost" icon={TextUnderlineIcon} label="Underline" pressed={on.underline} onClick={flip("underline")} />
        </Strip>
      </Cell>
    </div>
  );
}

function All({ state }: { state: string }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--basalt-space-10)" }}>
      <Groups state={state} />
      <Rings state={state} />
      <Toggles state={state} />
    </div>
  );
}

export const ROUND_113: Round = {
  id: "113",
  title: "Look port O2: joined controls (ButtonGroup, ToggleGroup)",
  reviewed: false,
  summary:
    "Joined controls read as one object. ButtonGroup joins Buttons, IconButtons, an Input or a MenuTrigger: outer corners keep their radius, a joined inner corner is 0, and one seam on the later member's start edge divides two members (border-divider between secondary or ghost ones, action-primary-text between two primary ones, two outline edges overlapped by a hairline). A member's ring is drawn inside it at −2; on a primary member it is doubled, so it shows on the fill. ToggleGroup is the same strip of ghost toggles in a Toolbar, each on or off by itself. Before is Basalt as shipped: the same controls apart.",
  steps: [
    {
      id: "groups",
      name: "The groups, before and after",
      intro: "A pager, words, outline, ghost, the two split buttons, a field and its button, and a large pair. Before: the same members side by side with space-2 between, as a Toolbar is laid out today.",
      decisions: ["The seam is inset on the later member's start edge and as tall as it: never a mark of state.", "Mixed variants (a primary beside a secondary) take no seam: their fills divide them.", NOT_REVIEWED],
      tryIt: ["Open the split button's arrow: its menu is a MenuTrigger's, as shipped.", "Press a member: the colour steps, nothing scales."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <Groups state={state} />,
    },
    {
      id: "rings",
      name: "Focus and hover",
      intro: "A joined member's ring is drawn inside it at −2, so it never crosses its neighbour. On the primary fill the ring is doubled: border-focus at −2 and 2px of action-primary-text inside it (9.27:1 dark, 8.10:1 light, where border-focus on the fill alone is 1.65 and 2.12). A hovered member is raised so its edge is drawn whole.",
      decisions: ["Rule 2 (a ring that touches the inverse fill is doubled) and rule 5 (a joined member's ring is at −2).", NOT_REVIEWED],
      tryIt: ["Tab into the split button and on to its arrow."],
      states: ["before"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Rings state={state} />,
    },
    {
      id: "toggles",
      name: "Toggle Group, before and after",
      intro: "Ghost toggles, each on its own hairline edge, overlapped, so the strip's edge and the lines between members are those edges. Pressed is the latched fill and the glyph's selected form; a text toggle keeps its reserved 16 seat, which shows the check where its glyph has none.",
      decisions: ["Each member toggles by itself (aria-pressed); one of many stays SegmentedControl.", "The strip is a toolbar: one tab stop and the arrow keys between members.", NOT_REVIEWED],
      tryIt: ["Tab to the strip, walk it with the arrows, press Space on a member."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <Toggles state={state} />,
    },
    {
      id: "modes",
      name: "Forced colours and more contrast",
      intro: "Forced colours: the seam is the members' own ButtonText borders, overlapped, and the ring is the system's. More contrast: two secondaries draw their own edges and overlap by a hairline; the primary pair's seam is unchanged.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast and look at the pager and the split buttons."],
      states: ["forced-colours", "more-contrast", "before-forced-colours", "before-more-contrast"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <All state={state} />,
    },
  ],
};
