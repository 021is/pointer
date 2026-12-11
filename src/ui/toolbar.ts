// The floating bar. The 021 mark drags it and Turn lays it out vertical (place.ts, on a phone too);
// every button shows its name and key on hover. Its
// groups (Edvard, 2026-11-19: "group them"): [Page Move] | [Pick Comment Idea Crop] | [draw ▾]
// (draw-menu.ts) Icon | colours (color-menu.ts), image | Styles Undo Redo Clear | Picture|Text | Copy ▾. Crops, the
// drawing tools, icons, colours and image upload are for a picture, so Text hides them (Gap stays
// on its key G, its text says enough); a drawing key pressed in Text switches back to Picture.
// Copy is a split button (copy-menu.ts) whose menu offers the four outputs. On a narrow viewport,
// and turned vertical on any, the bar keeps what fits (fit.ts) and puts the rest behind More (compact.ts), in the tool sheet's
// groups (sheet.ts): the same buttons, moved between the arrangements (layout.ts).

import type { Color } from "../marks/types";
import { IS_MAC } from "../shared/platform";
import { visibleView } from "../shared/view";
import { createColorMenu } from "./color-menu";
import { NARROW, buttonName, createCompact, staysOpen } from "./compact";
import { type CopyMenu, createCopyMenu } from "./copy-menu";
import { type Laid, Relayout, fitRow, relayout, rowCandidates, seenPart } from "./fit";
import { type IconName, icon } from "./icons";
import type { Costs } from "../capture/estimate";
import { DEFAULT_OUTPUT, type Output } from "../shared/output";
import { type CopyOption, type State, type Tool, pictureOnly } from "./state";
import { type DrawEntry, createDrawMenu } from "./draw-menu";
import { REDO_KEY, UNDO_KEY } from "./history";
import { type Parts, createLayout } from "./layout";
import { createPlacer } from "./place";
import { createSheet } from "./sheet";
import type { StylesLook } from "./styles";
import type { BarDir, BarPlace, BarSpots } from "../shared/messages";

export type BarActions = {
  tool: (t: Tool) => void;
  color: (c: Color) => void;
  output: (o: Output) => void;
  upload: () => void;
  styles: () => void;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  copy: () => void;
  copyAs: (o: Output) => void;
  preview: () => void;
  /** Copy's on/off rows: clear after copy, the reading guide. */
  option: (name: CopyOption, on: boolean) => void;
  estimate: () => Promise<Costs>;
  close: () => void;
  /** The bar was moved, turned or put back: keep its place for the site (keep/place-ask.ts). */
  keepPlace: (p: BarPlace) => void;
};

/** Where a tool sits on the bar: its own button in "use", "mark" or "icon", or inside the draw button. */
type Entry = DrawEntry & { group: "use" | "mark" | "draw" | "icon" };

export const TOOLS: readonly Entry[] = [
  { group: "use", tool: "page", key: "V", icon: "page", title: "Use the page" },
  { group: "use", tool: "move", key: "M", icon: "move", title: "Move marks and images · Delete removes" },
  { group: "mark", tool: "pick", key: "P", icon: "pick", title: "Pick: edit an element's CSS" },
  { group: "mark", tool: "comment", key: "C", icon: "comment", title: "Comment" },
  { group: "mark", tool: "idea", key: "Q", icon: "idea", title: "Idea: ask your agent how to make it better" },
  { group: "mark", tool: "crop", key: "X", icon: "crop", title: "Crop a component or a frame" },
  { group: "draw", tool: "pen", key: "D", icon: "pen", title: "Pen · Shift: straight" },
  { group: "draw", tool: "arrow", key: "A", icon: "arrow", title: "Arrow · Shift: 45°" },
  { group: "draw", tool: "box", key: "B", icon: "box", title: "Box · Shift: square" },
  { group: "draw", tool: "ellipse", key: "E", icon: "ellipse", title: "Ellipse · Shift: circle" },
  { group: "draw", tool: "gap", key: "G", icon: "gap", title: "Gap: drag from one element to another to measure the space" },
  { group: "draw", tool: "text", key: "T", icon: "text", title: "Text on the page" },
  { group: "icon", tool: "icon", key: "L", icon: "icons", title: "Icon: click a spot, then choose an icon" },
];

export const COLOR_KEYS: readonly Color[] = ["red", "blue", "yellow"];

/** The narrow sheet shows the colours only for what they colour by hand: the draw button's tools
 *  and Icon (Edvard, 2026-11-24). The keys 1, 2, 3 work with every tool. */
export const colorsShown = (tool: Tool) => TOOLS.some((t) => t.tool === tool && (t.group === "draw" || t.group === "icon"));

const MOD = IS_MAC ? "⌘" : "Ctrl+";
const CLEAR_KEY = IS_MAC ? "⇧⌫" : "Shift+Delete";

/** A button's hover tip and its accessible name, with its key; and its short name, shown under
 *  its icon in the narrow bar's open sheet. */
function tip(b: HTMLElement, text: string, key: string) {
  b.dataset.tip = key ? `${text}  ${key}` : text;
  b.dataset.name = buttonName(text);
  b.setAttribute("aria-label", key ? `${text} (${key})` : text);
}

function button(name: IconName | null, text: string, key: string, onClick: () => void, label?: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  if (name) b.append(icon(name));
  if (label) b.append(Object.assign(document.createElement("span"), { className: "label", textContent: label }));
  tip(b, text, key);
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

/** The picture-only controls: Text hides them (and a wide bar's group left with none of its own). */
const forPicture = (...els: HTMLElement[]) => {
  for (const el of els) el.dataset.only = "picture";
};

/** The seen length the narrow bar runs along, as its CSS reads it (--view-width or --view-height,
 *  shared/view.ts): the width for a row, the height for a column. */
const seenLength = (column: boolean) => {
  const view = visibleView();
  return Math.round(column ? view.h : view.w);
};

/** One of the bar's own elements, by its class. */
function partOf(root: Element, selector: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`the bar has no ${selector}`);
  return el;
}

/** Runs a re-arrangement and gives focus back to the button that had it: moving a node drops it. */
function keepingFocus(bar: HTMLElement, arrange: () => void) {
  const root = bar.getRootNode();
  const had = root instanceof ShadowRoot ? root.activeElement : bar.ownerDocument.activeElement;
  arrange();
  if (had instanceof HTMLElement && bar.contains(had)) had.focus();
}

export type Toolbar = {
  el: HTMLElement;
  update: (s: State, styles: StylesLook) => void;
  flash: (message: string) => void;
  /** Esc's first ways out: an open ▾ menu closed, else a narrow bar's sheet; true when one was open. */
  collapse: () => boolean;
  /** The spots kept for this site, loaded when Pointer opens. */
  setPlace: (p: BarSpots) => void;
  /** Which way the bar runs: kept for every site, set when Pointer opens. */
  dir: () => BarDir;
  setDir: (dir: BarDir) => void;
};

export function createToolbar(act: BarActions): Toolbar {
  const bar = document.createElement("div");
  bar.className = "bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Pointer");
  bar.addEventListener("pointerdown", (e) => e.stopPropagation());

  const tools = new Map<Tool, HTMLButtonElement>();
  for (const t of TOOLS.filter((e) => e.group !== "draw")) {
    const b = button(t.icon, t.title, t.key, () => act.tool(t.tool));
    if (pictureOnly(t.tool)) forPicture(b);
    tools.set(t.tool, b);
  }
  const own = (t: Tool) => {
    const b = tools.get(t);
    if (!b) throw new Error(`the bar has no ${t} button`);
    return b;
  };
  const draw = createDrawMenu({
    entries: TOOLS.filter((t) => t.group === "draw"),
    button: (e, onClick) => button(e.icon, e.title, e.key, onClick),
    caret: (onClick) => button(null, "More drawing tools", "", onClick, "▾"),
    tip,
    choose: act.tool,
  });

  const colors = createColorMenu({ colors: COLOR_KEYS, button: (text, key, onClick) => button(null, text, key, onClick), choose: act.color });
  const image = button("upload", `Add an image (or paste: ${MOD}V)`, "", act.upload);
  forPicture(draw.el, colors.el, image);

  const styles = button("styles", "Styles of the last pick", "S", act.styles);
  const undo = button("undo", "Undo", UNDO_KEY, act.undo);
  const redo = button("redo", "Redo", REDO_KEY, act.redo);
  const clear = button("clear", "Clear everything", CLEAR_KEY, act.clear);

  const menu: CopyMenu = createCopyMenu({
    copy: button("copy", "Copy for the agent", `${MOD}C`, act.copy, "Copy"),
    caret: button(null, "Choose what Copy gives, see its cost, preview it", "", () => menu.toggle(), "▾"),
    copyAs: act.copyAs,
    preview: act.preview,
    option: act.option,
    estimate: act.estimate,
  });
  // Picture lights for both picture outputs; the Copy menu tells Picture + text from Picture only.
  const outputs = new Map<"picture" | "text", HTMLButtonElement>([
    ["picture", button("picture", "Copy gives a picture", "I", () => act.output(DEFAULT_OUTPUT), "Picture")],
    ["text", button("textOnly", "Copy gives the text only, ~3× cheaper", "I", () => act.output("text"), "Text")],
  ]);
  const toggle = Object.assign(document.createElement("span"), { className: "switch" });
  toggle.append(...outputs.values());
  const close = button("close", "Close Pointer", "Esc", act.close);
  close.classList.add("close");

  const sheet = createSheet();
  const compact = createCompact(bar, sheet.el, tip);
  staysOpen(undo, redo, clear, colors.el, toggle);

  const tool = { page: own("page"), move: own("move"), pick: own("pick"), comment: own("comment"), idea: own("idea"), crop: own("crop"), icon: own("icon") };
  const carets = { drawCaret: partOf(draw.el, ".caret"), copyCaret: partOf(menu.el, ".caret") };
  const parts: Parts = { ...tool, ...carets, draw: draw.el, colors: colors.el, image, undo, redo, clear, styles, output: toggle, copy: menu.el };
  const placer = createPlacer(bar, act.keepPlace);
  let shown: Output = DEFAULT_OUTPUT;
  let colorsSeen = false;
  const turn = button("turn", "Turn the bar: vertical or horizontal", "", () => {
    placer.turn();
    arrange();
  });
  turn.classList.add("turn");
  staysOpen(turn);
  const layout = createLayout(bar, parts, { grip: placer.grip, turn, exit: close, toggle: compact.toggle, sheet });
  layout.wide();
  // The narrow bar is laid out again when its length, its way or the output changes (fit.ts), and
  // its sheet closed when the length or the way changes; app.ts updates the bar on every resize.
  // Each time, the sheet hides a group left with nothing to show (a column holds every Edit tool).
  // A vertical bar is always the narrow one run down the seen height, on a wide screen too: icons
  // only, as many as fit, More at its end (Edvard, 2026-12-10: "I can't see the all tools when is
  // vertical and it doesn't look slim").
  const narrow = window.matchMedia(NARROW);
  let laid: Laid = { kind: "wide" };
  function arrange() {
    const column = placer.dir() === "column";
    const now: Laid = narrow.matches || column ? { kind: "narrow", length: seenLength(column), output: shown, dir: placer.dir() } : { kind: "wide" };
    const change = relayout(laid, now);
    if (change === Relayout.KEEP) placer.keepIn();
    else {
      if (change === Relayout.CLOSE_AND_ARRANGE) compact.collapse();
      keepingFocus(bar, () => {
        if (now.kind === "wide") layout.wide();
        // Laid only once measured: a bar not yet on screen measures nothing, and the next update tries again.
        if (now.kind === "wide" || fitNarrow(now.length, now.output, column)) laid = now;
      });
      placer.apply();
    }
    sheet.show((p) => seenPart(p, shown, colorsSeen));
  }
  /** Every candidate in the row, its lengths read, then the row that fits: one task, no paint
   *  between. False when nothing could be measured (the bar not laid out yet). */
  function fitNarrow(length: number, output: Output, column: boolean): boolean {
    layout.narrow(new Set(rowCandidates(output, column)));
    const sizes = layout.sizes(column);
    layout.narrow(fitRow(length, output, sizes, column));
    return sizes.more > 0;
  }

  return {
    el: bar,
    flash: menu.flash,
    collapse: () => menu.close() || draw.close() || colors.close() || compact.collapse(),
    setPlace(p) {
      placer.set(p);
      arrange();
    },
    dir: placer.dir,
    setDir(dir) {
      placer.setDir(dir);
      arrange();
    },
    update(s, look) {
      shown = s.output;
      colorsSeen = colorsShown(s.tool);
      arrange();
      bar.dataset.output = s.output;
      bar.dataset.colors = colorsSeen ? "shown" : "hidden";
      styles.dataset.state = look.state;
      styles.setAttribute("aria-pressed", String(look.state === "open"));
      tip(styles, look.tip, "S");
      for (const [t, b] of tools) b.setAttribute("aria-pressed", String(t === s.tool));
      draw.update(s.tool);
      colors.update(s.color);
      const lit = s.output === "text" ? "text" : "picture";
      for (const [o, b] of outputs) b.setAttribute("aria-pressed", String(o === lit));
      menu.update(s);
    },
  };
}
