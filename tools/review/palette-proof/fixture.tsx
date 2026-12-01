// The palette pixel proof's fixture (cimip-gaps-3 T9, DECISIONS 403, test 1; T10, DECISIONS 422, section 12): one of every reader the palettes change,
// built against a checkout's own dist, so main and the branch render the same markup. It uses only components and props that main has. T10 adds every
// reader of a hooked token: a heatmap and lit bars with a picked day, a primary Button with a count, a note and selected text (enabled and in a disabled
// fieldset), a focal diagram node, the smoked chrome over light and dark content, wells and plates at every level, a scrolled pinned table with a hovered
// and a selected row, a skeleton, status callouts and kbd chips in an open menu. With ?palette=nested it is all inside <PaletteScope palette="basalt">
// within a tint, so its interior must be the default page's, popups included. The runner (palette-proof.mjs) shoots it with no
// palette attribute and with data-palette="basalt", in both themes, at 1440 and 390, at rest, hovered, pressed, focused, under more contrast and in
// forced colours; main's and the branch's shots must match pixel for pixel.
import * as React from "react";
import { createRoot } from "react-dom/client";

import {
  Callout, Card, Heatmap, KanbanDiagram, Menu, MenuContent, MenuItem, MenuTrigger, PaletteScope, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead,
  TableHeader, TableRow, TimeChart,
  Button, Checkbox, ChoiceCard, ChoiceCardGroup, Combobox, Field, FileInput, IconButton, Input, Link, LinkTab, LinkTabs, NumberField, OptionChips, Pagination,
  Radio, RadioGroup, RichText, SearchField, SearchTrigger, Segment, SegmentedControl, Select, Switch, Tab, Tabs, TabsList, TabsPanel, TextButton, Textarea,
  ThemeChoiceControl, PlusGlyph, FileDrop, useFileQueue, Popover, PopoverTrigger, PopoverContent, Tooltip,
} from "@srasyndicate/basalt";

const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" };
const column: React.CSSProperties = { display: "grid", gap: 16, maxWidth: 360 };

function Search() {
  const [value, setValue] = React.useState("granite");
  return <SearchField label="Search the catalogue" value={value} onValueChange={setValue} />;
}

function Readers() {
  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div style={row}>
        {(["primary", "secondary", "outline", "ghost", "danger"] as const).map((variant) => <Button key={variant} variant={variant}>{variant}</Button>)}
        <IconButton icon={PlusGlyph} label="Add" variant="secondary" />
      </div>
      <div style={row}>
        {(["xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl"] as const).map((size) => <Button key={size} size={size} variant="primary">Size {size}</Button>)}
        {(["xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl"] as const).map((size) => <Button key={`s${size}`} size={size} variant="secondary">{size}</Button>)}
        <Button variant="secondary" size="lg">Large</Button>
      </div>
      <div style={row}>
        <Button variant="primary" disabled>Disabled</Button>
        <Button variant="secondary" disabled>Disabled</Button>
        <Button variant="outline" disabled>Disabled</Button>
        <Button variant="primary" loading>Saving</Button>
        <Button variant="secondary" loading>Saving</Button>
      </div>
      <div style={row}>
        <Button variant="primary" count={3}>Basket</Button>
        <Button variant="primary" count={0}>Saved</Button>
        <Button variant="secondary" count={12}>Filters</Button>
        <Button variant="secondary" count={3}>Readings</Button>
        <Button variant="secondary" count={0}>Alerts</Button>
        <Button variant="primary" amount="$24.00">Pay</Button>
      </div>
      <div style={{ ...row, maxWidth: 420 }}>
        <Button variant="primary" note="Ships in two days">Standard delivery</Button>
        <Button variant="secondary" note="Pick up on Friday">Collect</Button>
      </div>
      <Pagination page={3} pageCount={9} onPageChange={() => {}} />
      <Pagination page={2} pageCount={5} hrefForPage={(n) => `#page-${n}`} />
      <Tabs defaultValue="b">
        <TabsList>
          <Tab value="a">Overview</Tab>
          <Tab value="b">Readings</Tab>
          <Tab value="c">History</Tab>
        </TabsList>
      </Tabs>
      <Tabs defaultValue="b" orientation="vertical">
        <TabsList>
          <Tab value="a">General</Tab>
          <Tab value="b">Sharing</Tab>
          <Tab value="c">Billing</Tab>
        </TabsList>
        <TabsPanel value="a">General</TabsPanel>
        <TabsPanel value="b">Sharing</TabsPanel>
        <TabsPanel value="c">Billing</TabsPanel>
      </Tabs>
      <LinkTabs aria-label="Sections">
        <LinkTab href="#one">One</LinkTab>
        <LinkTab href="#two" current>Two</LinkTab>
        <LinkTab href="#three">Three</LinkTab>
      </LinkTabs>
      <SegmentedControl defaultValue="week" aria-label="Range">
        <Segment value="day">Day</Segment>
        <Segment value="week">Week</Segment>
        <Segment value="month">Month</Segment>
      </SegmentedControl>
      <ThemeChoiceControl />
      <div style={row}>
        <Checkbox defaultChecked>Checked</Checkbox>
        <Checkbox indeterminate>Mixed</Checkbox>
        <Checkbox>Off</Checkbox>
        <Checkbox defaultChecked disabled>Disabled</Checkbox>
        <Switch defaultChecked>On</Switch>
        <Switch>Off</Switch>
      </div>
      <RadioGroup defaultValue="b" aria-label="Size">
        <Radio value="a">Small</Radio>
        <Radio value="b">Medium</Radio>
      </RadioGroup>
      <OptionChips legend="Finish" options={[{ value: "matte", label: "Matte" }, { value: "gloss", label: "Gloss" }, { value: "satin", label: "Satin", unavailable: "Out of stock" }]} defaultValue="matte" />
      <ChoiceCardGroup>
        <ChoiceCard name="plan" value="a" title="Monthly" description="Billed each month" defaultChecked />
        <ChoiceCard name="plan" value="b" title="Yearly" description="Billed once a year" />
      </ChoiceCardGroup>
      <div style={column}>
        <Field label="Name"><Input defaultValue="Ada" /></Field>
        <Field label="Large"><Input controlSize="lg" defaultValue="Large field" /></Field>
        <Field label="Extra large"><Input controlSize="xl" defaultValue="Extra large field" /></Field>
        <Field label="Invalid" error="Enter a name"><Input defaultValue="" aria-invalid /></Field>
        <Field label="Disabled"><Input defaultValue="Locked" disabled /></Field>
        <Field label="Notes"><Textarea defaultValue="Two lines of notes" /></Field>
        <Field label="Region"><Select options={[{ value: "n", label: "North" }, { value: "s", label: "South" }]} defaultValue="n" /></Field>
        <Field label="Large region"><Select controlSize="lg" options={[{ value: "n", label: "North" }, { value: "s", label: "South" }]} defaultValue="s" /></Field>
        <Field label="Colour"><Combobox options={[{ value: "slate", label: "Slate" }, { value: "sand", label: "Sand" }]} /></Field>
        <Field label="Quantity"><NumberField defaultValue={2} /></Field>
        <Field label="Attachment"><FileInput /></Field>
        <Search />
        <SearchTrigger />
      </div>
      <div data-density="compact" style={{ display: "grid", gap: 12, maxWidth: 360 }}>
        <Button size="lg" variant="primary">Compact large</Button>
        <Field label="Compact large"><Input controlSize="lg" defaultValue="Compact" /></Field>
        <Tabs defaultValue="a"><TabsList><Tab value="a">One</Tab><Tab value="b">Two</Tab></TabsList></Tabs>
      </div>
      <p style={{ margin: 0 }}>
        A <Link href="#a">link in a sentence</Link>, a <TextButton>text button</TextButton> and a <TextButton quiet>quiet one</TextButton>.
      </p>
      <RichText><p>Rich text with <a href="#b">an inline link</a>.</p></RichText>
    </div>
  );
}

const heatDays = Array.from({ length: 84 }, (_, i) => ({ date: new Date(Date.UTC(2025, 10, 3) + i * 86_400_000).toISOString().slice(0, 10), value: i % 11 === 0 ? 3 : i % 6 === 0 ? 1 : i % 9 === 0 ? 2 : i % 4 === 0 ? 4 : 0 }));
const chartDays = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2025, 10, 10) + i * 86_400_000).toISOString().slice(0, 10));
const chartValues = [42, 55, 38, 61, 70, 33, 48, 52, 66, 44, 58, 71, 39, 63];
const BOARD = {
  title: "Orders for Saturday", summary: "Three orders, the wedding cake in the oven.",
  columns: [{ id: "new", label: "New" }, { id: "baking", label: "Baking" }, { id: "ready", label: "Ready" }],
  cards: [
    { id: "o1", column: "new", kind: "Order 12", name: "Rye loaves" },
    { id: "o2", column: "baking", kind: "Order 9", name: "Wedding cake", focal: true },
    { id: "o3", column: "ready", kind: "Order 7", name: "Croissants" },
  ],
  legend: { focal: "In the oven" },
};
const ROWS = Array.from({ length: 5 }, (_, i) => ({ name: `Gauge ${i + 1} at the river mouth`, reading: `${(1.2 + i / 10).toFixed(1)} m`, time: `Nov ${20 + i}`, place: ["North", "South", "East", "West", "Delta"][i]!, note: i % 2 ? "Steady" : "Rising" }));

/** Wells and plates at one level: a well, the lit row's plate on the level and the solid plate, each with ink on it. */
function Surfaces({ depth }: { depth: number }) {
  const swatch: React.CSSProperties = { padding: "6px 10px", borderRadius: 6 };
  const body = (
    <div style={{ display: "grid", gap: 8 }}>
      <span>Level {depth}</span>
      <div style={{ ...swatch, background: "var(--_well, var(--basalt-surface-sunken))" }}>A well</div>
      <div style={{ ...swatch, background: "var(--_plate, var(--basalt-plate))", color: "var(--basalt-text-primary)" }}>A lit row</div>
      <div style={{ ...swatch, background: "var(--basalt-plate)", color: "var(--basalt-text-secondary)" }}>A pressed toggle</div>
      {depth < 3 ? <Surfaces depth={depth + 1} /> : null}
    </div>
  );
  return depth === 0 ? body : <Card>{body}</Card>;
}

/** Blocks H3 (#186): FileInput and FileDrop at rest (the runner hovers, presses and focuses them with the rest), each under a real drag that carries a
 * file (a dragenter with a DataTransfer, the event the component answers), and a full drop, which never draws the hover edge. FileDrop's hover edge is the
 * one palette exception: drawn with no palette, replaced by a palette's field-edge-hover. */
function Files() {
  const nouns = { noun: ["photo", "photos"] as const };
  const rest = useFileQueue(nouns);
  const dragged = useFileQueue(nouns);
  const full = useFileQueue({ ...nouns, maxFiles: 1 });
  const root = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const photo = (name: string) => new File([new Uint8Array(1200)], name, { type: "image/jpeg", lastModified: Date.UTC(2026, 10, 27, 15, 0) });
    for (const input of el.querySelectorAll<HTMLInputElement>("[data-proof-drag] input[type=file]")) {
      const transfer = new DataTransfer();
      transfer.items.add(photo("label.jpg"));
      input.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: transfer }));
    }
    const input = el.querySelector<HTMLInputElement>("[data-proof-full] input[type=file]");
    if (input) {
      const transfer = new DataTransfer();
      transfer.items.add(photo("packet.jpg"));
      input.files = transfer.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, []);
  return (
    <div id="t10-files" ref={root} style={{ ...column, maxWidth: 480 }}>
      <Field label="Photo"><FileInput /></Field>
      <div data-proof-drag><Field label="Photo, under a drag"><FileInput /></Field></div>
      <Field label="Label photos"><FileDrop queue={rest} /></Field>
      <div data-proof-drag><Field label="Label photos, under a drag"><FileDrop queue={dragged} /></Field></div>
      <div data-proof-full><Field label="Label photo, full"><FileDrop queue={full} /></Field></div>
    </div>
  );
}

/** Fix pass 3: the scope shapes of the PR's matrix that a page with no palette can hold. Basalt scopes nested directly and through a div, one to three
 * deep, unthemed and themed, inside cards at levels 1 and 2 and inside a well; a field and a well inside a scope. Off a tint each must paint what main's bare
 * divs paint. */
function ScopeShapes() {
  const controls = <><Button variant="secondary">Save</Button><Button variant="ghost" pressed icon={PlusGlyph}>Held</Button><Input aria-label="Name" defaultValue="Rye" /></>;
  // S adds no element of its own (fix pass 4, Astra's fourth review): S inside S is a scope directly inside a scope; the row div is the innermost child.
  const S = ({ theme, children }: { theme?: "light" | "dark"; children: React.ReactNode }) => <PaletteScope palette="basalt" theme={theme}>{children}</PaletteScope>;
  const R = <div style={row}>{controls}</div>;
  const shapes: React.ReactNode[] = [
    <S><S>{R}</S></S>,
    <S theme="dark"><S>{R}</S></S>,
    <S><S theme="light">{R}</S></S>,
    <S><div><S>{R}</S></div></S>,
    <S><S><S>{R}</S></S></S>,
    <S><div style={{ background: "var(--basalt-surface-sunken)", padding: 12 }}>{R}</div></S>,
  ];
  return (
    <div id="t10-scope-shapes" style={{ display: "grid", gap: 12 }}>
      {[1, 2].flatMap((level) => shapes.map((shape, i) => {
        const wrapped = level === 1 ? <Card>{shape}</Card> : <Card><Card>{shape}</Card></Card>;
        return <div key={`${level}-${i}`}>{wrapped}</div>;
      }))}
      <div style={{ background: "var(--basalt-surface-sunken)", padding: 12 }}>{shapes[0]}</div>
    </div>
  );
}

/** Fix pass 4 (Astra's fourth review): popups opened from inside a basalt scope (a menu, a select, a popover, a tooltip), a menu rendered through a basalt
 * scope (`render`, which passes the popup's own level), its second row highlighted by the runner's pointer, and a section the page paints with its own
 * `@layer reset` rule (run.mjs writes it), holding a plain div and basalt scopes. */
function PopupsAndReset() {
  const regions = [{ value: "n", label: "North" }, { value: "s", label: "South" }];
  return (
    <div id="t10-popups" style={{ display: "grid", gap: 16 }}>
      <PaletteScope palette="basalt">
        <div style={{ ...row, alignItems: "flex-start", minHeight: 240, columnGap: 140 }}>
          <Menu defaultOpen modal={false}><MenuTrigger render={<Button variant="secondary">Scoped menu</Button>} /><MenuContent><MenuItem>Duplicate</MenuItem><MenuItem>Rename</MenuItem></MenuContent></Menu>
          <div style={{ width: 200 }}><Select aria-label="Scoped region" open options={regions} defaultValue="n" /></div>
          <Popover open><PopoverTrigger render={<Button variant="secondary">Scoped popover</Button>} /><PopoverContent><p style={{ margin: 0 }}>In a basalt scope.</p></PopoverContent></Popover>
        </div>
        <div style={{ ...row, paddingTop: 48 }}><Tooltip content="A scoped tooltip" defaultOpen><Button variant="secondary">Tip</Button></Tooltip></div>
      </PaletteScope>
      <div style={{ minHeight: 200 }}>
        <Menu defaultOpen modal={false}>
          <MenuTrigger render={<Button variant="secondary">Rendered through a scope</Button>} />
          <MenuContent render={<PaletteScope palette="basalt" />}><MenuItem>Duplicate</MenuItem><MenuItem data-proof-highlight="">Rename</MenuItem></MenuContent>
        </Menu>
      </div>
      {/* Astra's inherited-token case (review 5, finding 1; build answer 6): a section that sets primary ink to secondary, a basalt scope inside it. */}
      <section style={{ ["--basalt-text-primary" as string]: "var(--basalt-text-secondary)", display: "grid", gap: 8 }}>
        <PaletteScope palette="basalt"><Button variant="secondary">Inherited ink</Button></PaletteScope>
      </section>
      <section id="t10-reset" style={{ display: "grid", gap: 8 }}>
        <div><p style={{ margin: 0 }}>A plain div under the page's own @layer reset rule</p></div>
        <PaletteScope palette="basalt"><p style={{ margin: 0 }}>A basalt scope under the same rule</p><Button variant="secondary">Save</Button></PaletteScope>
        <PaletteScope palette="basalt" theme="dark"><p style={{ margin: 0 }}>A themed basalt scope under the same rule</p></PaletteScope>
      </section>
    </div>
  );
}

function ThemedScopes() {
  const inner = <><Button variant="secondary">Save</Button><Button variant="secondary" count={3}>Replies</Button><Button variant="ghost" pressed icon={PlusGlyph}>Held</Button></>;
  const wrap = (level: number, child: React.ReactNode): React.ReactNode => (level === 0 ? child : <Card>{wrap(level - 1, child)}</Card>);
  return (
    <div id="t10-themed-scopes" style={{ display: "grid", gap: 12 }}>
      {(["dark", "light"] as const).flatMap((theme) => [0, 1, 2, 3].map((level) => (
        <div key={`${theme}-${level}`}>{wrap(level, <PaletteScope palette="basalt" theme={theme}><div style={row}>{inner}</div></PaletteScope>)}</div>
      )))}
    </div>
  );
}

function T10Readers() {
  return (
    <div style={{ display: "grid", gap: 24, marginTop: 24 }}>
      <div id="t10-select" style={{ display: "grid", gap: 12 }}>
        <p style={{ margin: 0 }}>Selected words in a sentence, then a primary Button with its count and its note.</p>
        <div style={row}>
          <Button variant="primary" count={3}>Basket</Button>
          <Button variant="primary" count={0}>Saved</Button>
          <Button variant="primary" note="Ships in two days">Standard delivery</Button>
        </div>
      </div>
      <fieldset disabled style={{ border: 0, margin: 0, padding: 0, ...row }}>
        <Button variant="primary" count={5}>Held</Button>
        <Button variant="primary" note="Opens on Monday">Booking</Button>
      </fieldset>
      <Heatmap title="Alerts a day" summary="Alerts a day at the river mouth over twelve weeks." format={(v) => `${v} ${v === 1 ? "alert" : "alerts"}`} days={heatDays} />
      <div id="t10-chart">
        <TimeChart title="Minutes a day" kind="bar" lit days={chartDays} series={[{ id: "m", name: "Minutes", values: chartValues }]} summary="Minutes a day over fourteen days, ending at 63." format={String} fromZero />
      </div>
      <KanbanDiagram chrome zoom {...BOARD} />
      <div style={{ display: "grid", gap: 0 }}>
        {(["light", "dark"] as const).map((theme) => (
          <div key={theme} data-theme={theme} style={{ background: theme === "light" ? "var(--basalt-surface-1)" : "var(--basalt-surface-0)", color: "var(--basalt-text-primary)", padding: "48px 16px 16px", position: "relative" }}>
            <div className="basalt-chrome" style={{ position: "absolute", insetInline: 0, top: 0, height: 40, display: "flex", alignItems: "center", paddingInline: 16 }}>
              <span>The smoked bar</span>
            </div>
            <p style={{ margin: 0 }}>Content under the bar in a {theme} theme.</p>
          </div>
        ))}
      </div>
      <Surfaces depth={0} />
      {/* An existing caller (fix pass 1, Astra's finding 2): a basalt-only PaletteScope inside a well painted surface-sunken in secondary ink. It is no
          boundary, so it paints nothing and its words keep the well's ink, on every form of the page. */}
      <div style={{ background: "var(--basalt-surface-sunken)", color: "var(--basalt-text-secondary)", padding: 16, borderRadius: 8 }}>
        <PaletteScope palette="basalt"><p style={{ margin: 0 }}>Words in a basalt scope inside a well</p><Button variant="secondary" count={2}>Inside the well</Button></PaletteScope>
      </div>
      <Files />
      {/* Fix pass 2 (Astra's second review, finding 2): an existing caller's themed basalt scope inside cards, dark and light, at levels 0 to 3. On main a
          scope's data-theme reset its plate to plate-0; off a tint it still does, and it paints nothing of its own. */}
      <ThemedScopes />
      <ScopeShapes />
      <PopupsAndReset />
      <div id="t10-table">
        <TableContainer label="Gauges">
          <Table columns={[{}, { width: 120 }, { width: 120 }, { width: 120 }, { width: 160 }]} minWidth={880} pinned={1}>
            <TableHeader><TableRow><TableHead>Gauge</TableHead><TableHead>Reading</TableHead><TableHead>Time</TableHead><TableHead>Place</TableHead><TableHead>Note</TableHead></TableRow></TableHeader>
            <TableBody>
              {ROWS.map((r, i) => (
                <TableRow key={r.name} selected={i === 1} data-proof-row={i === 2 ? "hover" : undefined}>
                  <TableCell>{r.name}</TableCell><TableCell>{r.reading}</TableCell><TableCell>{r.time}</TableCell><TableCell>{r.place}</TableCell><TableCell>{r.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </div>
      <div style={{ display: "grid", gap: 8, maxWidth: 360 }}>
        <Skeleton width="60%" />
        <Skeleton width="40%" />
      </div>
      {(["info", "success", "warning", "danger"] as const).map((status) => <Callout key={status} status={status} title={`A ${status} callout`}>Its words sit on the callout's own level.</Callout>)}
      <div style={{ minHeight: 220 }}>
        <Menu defaultOpen modal={false}>
          <MenuTrigger render={<Button variant="secondary">Actions</Button>} />
          <MenuContent>
            <MenuItem shortcut="⌘D">Duplicate</MenuItem>
            <MenuItem shortcut="R">Rename</MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </div>
  );
}

function Proof() {
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      // A picked day on the lit bars (focus inside the plot), the table scrolled under its pinned column, then selected words over the primary Buttons.
      document.querySelector<HTMLElement>("#t10-chart [tabindex='0']")?.focus({ preventScroll: true });
      const port = document.querySelector<HTMLElement>("#t10-table .basalt-table-container");
      if (port) port.scrollLeft = 160;
      const area = document.getElementById("t10-select");
      if (area) window.getSelection()?.selectAllChildren(area);
    }, 200);
    return () => window.clearTimeout(timer);
  }, []);
  const page = (
    <>
      <Readers />
      <T10Readers />
    </>
  );
  return new URLSearchParams(location.search).get("palette") === "nested" ? <PaletteScope palette="basalt">{page}</PaletteScope> : page;
}

createRoot(document.getElementById("root")!).render(<Proof />);
