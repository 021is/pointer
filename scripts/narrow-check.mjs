// The narrow bar and its tool sheet in Chromium's device mode with touch, at phone and small
// tablet sizes, on the demo app (demo/: npm i && npm run dev) with the built extension (npm run
// build). It checks what a unit test cannot lay out: nothing off-screen, every target at least
// CELL px (a split button's ▾: CELL tall, CARET wide), the sheet at most 45% of the height, no tool both
// in the row and the sheet, every way to close the sheet (Esc, a tap outside, a finger dragging it
// down, a tool chosen), and the row's rhythm (Edvard, 2026-11-24, in Chrome on a Mac): icons only,
// every tool cell a CELL px square with its icon centred, each ▾ narrower than its tool and against
// it, one even gap between cells, Copy's icon at least 3:1 on its teal; the bar dragged, turned and
// put back (narrow-place.mjs); the column at desktop size (narrow-column.mjs); every ▾ menu on the
// screen (menu-fits.mjs). It prints one line per size and state as it goes, each problem the moment
// it is found (with the size and the step), the widest row's cell widths it saw (the record
// test/recorded-widths.ts copies), and exits 1 on any problem (annotated on CI: check.yml runs it).
// Usage: node scripts/narrow-check.mjs <playwright-core/index.mjs> [--chromium=<path>] [--out=<dir>]
// (Playwright's own Chromium unless a path is given; screenshots in the system's temp folder unless
// an out dir is given).
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { menusFit } from "./menu-fits.mjs";
import { desktopColumn } from "./narrow-column.mjs";
import { moveAndTurn } from "./narrow-place.mjs";
import { touchDrag } from "./touch-drag.mjs";

const [pw, ...flags] = process.argv.slice(2);
if (!pw) throw new Error("usage: node scripts/narrow-check.mjs <playwright-core/index.mjs> [--chromium=<path>] [--out=<dir>]");
const flag = (name) => flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);
const executablePath = flag("chromium");
const out = flag("out") ?? join(tmpdir(), "pointer-narrow-check");
// A path, absolute or relative to here, never a package name ("node_modules/…" would be one).
const { chromium } = await import(pathToFileURL(resolve(pw)).href);
const URL = "http://localhost:5173/";
/** A row cell's least size and a ▾'s least width, as src/ui/narrow-css.ts sets them (CELL, CARET):
 *  slimmer since 2026-12-10 ("it should get more compact and slimmer"). */
const CELL = 40;
const CARET = 20;
const SIZES = [
  [320, 568],
  [375, 667],
  [390, 844],
  [430, 932],
  [530, 860],
  [600, 960],
  [700, 1000],
  [767, 1024],
];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const problems = [];
/** A problem, said at once (so a run that stops later still shows it) and kept for the summary. */
const say = (size, state, msg) => {
  const line = `${size} ${state}: ${msg}`;
  problems.push(line);
  console.log(`PROBLEM ${line}`);
};

/** The demo with Pointer open, in a phone's device mode, or (phone false) a desktop window. */
async function open(w, h, phone = true) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.addScriptTag({ path: "dist/probe.js" });
  // The worker, stubbed: the kept-marks store has nothing.
  await page.evaluate(() => {
    window.chrome = { runtime: { sendMessage: async () => ({ ok: true, saved: null }) } };
  });
  await page.addScriptTag({ path: "dist/content.js" });
  await page.waitForTimeout(250);
  return { context, page };
}

/** The row, the sheet, every seen button (where it sits), whether the sheet's body scrolls. */
const measure = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector("pointer-overlay").shadowRoot.querySelector(".bar");
    // Boxes in the seen part (the visual viewport), where a person sees them on the screen.
    const v = window.visualViewport;
    const r = (el) => {
      const b = el.getBoundingClientRect();
      const [x, y] = [v?.offsetLeft ?? 0, v?.offsetTop ?? 0];
      return { left: b.left - x, right: b.right - x, top: b.top - y, bottom: b.bottom - y, width: b.width, height: b.height };
    };
    const buttons = [...bar.querySelectorAll("button")]
      .filter((b) => b.getClientRects().length > 0 && !b.closest(".menu"))
      .map((b) => ({
        name: b.dataset.name,
        label: b.getAttribute("aria-label"),
        caret: b.classList.contains("caret"),
        inSheet: !!b.closest(".sheet"),
        box: r(b),
      }));
    // The row's rhythm: its cells (a split button is one), each split button's tool and ▾, each
    // tool cell with its icon, and Copy's colours as drawn.
    const cells = [...bar.children].filter((c) => !c.classList.contains("sheet")).map(r);
    const groups = [...bar.children].filter((c) => c.matches(".drawgroup, .copygroup"));
    const pairs = groups
      .filter((g) => g.querySelector(":scope > .caret"))
      .map((g) => ({ name: g.firstElementChild.dataset.name, tool: r(g.firstElementChild), caret: r(g.querySelector(":scope > .caret")) }));
    const tools = [...bar.children]
      .flatMap((c) => (c.matches("button") ? [c] : groups.includes(c) ? [c.firstElementChild] : []))
      .map((b) => ({ name: b.dataset.name, box: r(b), icon: r(b.querySelector(".icon")), label: getComputedStyle(b, "::after").content }));
    const copy = bar.querySelector(":scope > .copygroup > button.copy");
    const copyLook = copy ? { color: getComputedStyle(copy).color, fill: getComputedStyle(copy).backgroundColor } : null;
    const open = bar.dataset.more === "open";
    const sheet = bar.querySelector(".sheet");
    const body = bar.querySelector(".sheet-body");
    const scrolls = open && body ? body.scrollHeight > body.clientHeight + 1 : false;
    const widths = Object.fromEntries(buttons.filter((b) => !b.inSheet).map((b) => [b.name, b.box.width]));
    return { bar: r(bar), sheet: open && sheet ? r(sheet) : null, buttons, cells, pairs, tools, copyLook, scrolls, open, widths };
  });

/** "rgb(r, g, b)" → its WCAG relative luminance. */
function luminance(css) {
  const [r, g, b] = (css.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The row's rhythm (Edvard's last round: icons only): every tool cell a square of at least
 *  CELL px with no name under it and its icon centred; each ▾ narrower than its tool, against it, as
 *  tall; one even gap between cells; Copy's white icon at least 3:1 on its fill. */
function rhythm(size, state, m) {
  for (const t of m.tools) {
    if (Math.abs(t.box.width - t.box.height) > 0.5 || t.box.width < CELL - 0.01) say(size, state, `${t.name} is ${t.box.width}×${t.box.height}, not a ${CELL} px square`);
    if (t.label !== "none" && t.label !== "normal") say(size, state, `${t.name} shows a name under its icon (${t.label})`);
    const dx = t.icon.left + t.icon.width / 2 - (t.box.left + t.box.width / 2);
    const dy = t.icon.top + t.icon.height / 2 - (t.box.top + t.box.height / 2);
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) say(size, state, `${t.name}'s icon is ${dx.toFixed(1)}, ${dy.toFixed(1)} px off its centre`);
  }
  for (const p of m.pairs) {
    if (p.caret.width >= p.tool.width) say(size, state, `${p.name}'s ▾ (${p.caret.width}) not narrower than its tool (${p.tool.width})`);
    if (Math.abs(p.caret.left - p.tool.right) > 1) say(size, state, `${p.name}'s ▾ is ${(p.caret.left - p.tool.right).toFixed(1)} px from its tool`);
    if (Math.abs(p.caret.height - p.tool.height) > 0.5) say(size, state, `${p.name}'s ▾ is not as tall as its tool`);
  }
  const gaps = m.cells.slice(1).map((c, i) => c.left - (m.cells[i]?.right ?? c.left));
  if (gaps.some((g) => Math.abs(g - (gaps[0] ?? g)) > 0.6)) say(size, state, `uneven gaps between cells: ${gaps.map((g) => g.toFixed(1)).join(" ")}`);
  if (m.copyLook && !m.copyLook.fill.startsWith("rgb(")) say(size, state, `Copy's fill is not solid: ${m.copyLook.fill}`);
  else if (m.copyLook && contrast(m.copyLook.color, m.copyLook.fill) < 3) say(size, state, `Copy's icon is ${contrast(m.copyLook.color, m.copyLook.fill).toFixed(2)}:1 on its fill`);
}

/** Every row cell's width as laid out, by its name, across all sizes and states (a cell's width
 *  is its own, whatever the size): printed at the end for test/recorded-widths.ts. */
const recorded = {};

const inside = (box, w, h) => box.left >= -0.5 && box.top >= -0.5 && box.right <= w + 0.5 && box.bottom <= h + 0.5;

function check(size, state, m, w, h) {
  if (!inside(m.bar, w, h)) say(size, state, "the bar is off-screen");
  if (m.sheet && !inside(m.sheet, w, h)) say(size, state, "the sheet is off-screen");
  if (m.sheet && m.sheet.height > 0.45 * h + 0.5) say(size, state, `sheet ${m.sheet.height.toFixed(0)} px > 45% of ${h}`);
  const row = m.buttons.filter((b) => !b.inSheet);
  Object.assign(recorded, m.widths);
  rhythm(size, state, m);
  for (const b of m.buttons) {
    const { box } = b;
    const small = b.caret && !b.inSheet ? box.height < CELL - 0.01 || box.width < CARET - 0.01 : Math.min(box.width, box.height) < CELL - 0.01;
    if (small) say(size, state, `${b.name} target ${box.width.toFixed(1)}×${box.height.toFixed(1)}`);
    const frame = b.inSheet ? m.sheet : m.bar;
    const off = box.left < frame.left - 0.5 || box.right > frame.right + 0.5 || (!m.scrolls && (box.top < frame.top - 0.5 || box.bottom > frame.bottom + 0.5));
    if (off) say(size, state, `${b.name} outside its ${b.inSheet ? "sheet" : "row"}`);
    if (b.inSheet && row.some((r) => r.label === b.label)) say(size, state, `${b.name} both in the row and the sheet`);
  }
  const pct = (px) => `${((px / h) * 100).toFixed(0)}% of h`;
  const sheet = m.sheet ? `, sheet ${m.sheet.width.toFixed(0)}×${m.sheet.height.toFixed(0)} (${pct(m.sheet.height)})${m.scrolls ? " scrolls" : ""}` : "";
  return `${size} ${state}: row ${m.bar.width.toFixed(0)}×${m.bar.height.toFixed(0)} [${row.map((b) => b.name).join(" ")}]${sheet}`;
}

/** A finger dragging the sheet down from its handle, 96 px (touch-drag.mjs). */
async function dragDown(context, page) {
  const head = await centre(page, ".sheet-head");
  if (!head) throw new Error("no sheet to drag");
  await touchDrag(context, page, head, { x: head.x, y: head.y + 96 });
}

/** Where an element of Pointer's is, as a finger sees it: its centre in the seen part (the visual
 *  viewport). A page wider than the phone pans the seen part, and Pointer's bar follows it. */
const centre = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector("pointer-overlay").shadowRoot.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const v = window.visualViewport;
    return { x: r.left + r.width / 2 - (v?.offsetLeft ?? 0), y: r.top + r.height / 2 - (v?.offsetTop ?? 0) };
  }, sel);

/** A finger's tap on Pointer's element. Never Playwright's locator.tap: it scrolls its target into
 *  view first, which pans the seen part of a page wider than the phone, and the bar, following that
 *  part, never holds still for it (CI, 2026-11-24: "element is not stable" at 320–430 px). */
async function tap(page, sel) {
  const at = await centre(page, sel);
  if (!at) throw new Error(`nothing to tap at ${sel}`);
  await page.touchscreen.tap(at.x, at.y);
}

/** Waits for the sheet to be open or closed (2 s at most); one that never gets there is a problem
 *  named with its step, and the false tells the caller to stop this size. */
async function expectOpen(page, want, size, step) {
  const isOpen = (w) => (document.querySelector("pointer-overlay").shadowRoot.querySelector(".bar").dataset.more === "open") === w;
  const ok = await page.waitForFunction(isOpen, want, { timeout: 2000 }).then(
    () => true,
    () => false,
  );
  if (!ok) say(size, step, want ? "the sheet did not open" : "the sheet did not close");
  return ok;
}

/** A line of the run's account, printed as it is made, so a run that stops shows how far it got. */
const print = (line) => console.log(line);

/** Every step at one size, in order; false at the first step that went wrong (its problem said). */
async function walk(context, page, size, w, h) {
  const more = async (step) => {
    await tap(page, "button.more-toggle");
    return expectOpen(page, true, size, step);
  };
  print(check(size, "closed", await measure(page), w, h));
  await page.screenshot({ path: `${out}/${w}-0-bar.png` });
  if (!(await moveAndTurn({ context, page, size, w, say, print, centre, tap, expectOpen, out }))) return false;
  if (!(await more("More"))) return false;
  print(check(size, "open", await measure(page), w, h));
  await page.screenshot({ path: `${out}/${w}-1-sheet.png` });
  await tap(page, ".bar > .drawgroup button.draw");
  if (!(await expectOpen(page, false, size, "choosing Pen")) || !(await more("More with Pen"))) return false;
  const pen = await measure(page);
  if (!pen.buttons.some((b) => b.name === "Red")) say(size, "Pen", "no colours with Pen");
  print(check(size, "open with Pen", pen, w, h));
  await tap(page, 'button[aria-label^="Undo"]');
  if (!(await measure(page)).open) {
    say(size, "Undo", "Undo closed the sheet");
    return false;
  }
  await page.keyboard.press("Escape");
  if (!(await expectOpen(page, false, size, "Esc")) || !(await more("More after Esc"))) return false;
  await page.touchscreen.tap(w / 2, 40);
  if (!(await expectOpen(page, false, size, "a tap outside")) || !(await more("More after a tap outside"))) return false;
  await dragDown(context, page);
  if (!(await expectOpen(page, false, size, "a drag down"))) return false;
  // A person lifts the finger before tapping again. Chrome made no click of a tap ~50 ms after a
  // drag's end, and at 300 ms (its double-tap timeout) did so 1 run in ~10: the robot waits
  // 500 ms, clear of that timeout and still quicker than a person taps again.
  await page.waitForTimeout(500);
  if (!(await more("More after a drag down"))) return false;
  await tap(page, 'button[aria-label^="Copy gives the text only"]');
  await page.waitForTimeout(250);
  print(check(size, "open in Text", await measure(page), w, h));
  // Esc closes the sheet, then Pointer itself (Edvard, 2026-11-24: "Esc closes Pointer").
  await page.keyboard.press("Escape");
  if (!(await expectOpen(page, false, size, "Esc on the open sheet"))) return false;
  await page.keyboard.press("Escape");
  if (await page.evaluate(() => document.querySelector("pointer-overlay") !== null)) say(size, "Esc", "a second Esc left Pointer open");
  return true;
}

for (const [w, h] of SIZES) {
  const size = `${w}×${h}`;
  const { context, page } = await open(w, h);
  // A step that throws (a tap that times out) is a problem of its size, never a silent stop: said
  // with Playwright's reason (its call log), and the page as it was saved beside the screenshots.
  await walk(context, page, size, w, h).catch(async (err) => {
    const log = String(err?.message ?? err)
      .split("\n")
      .filter((l) => l.trim() && !/^\s*- (waiting \d+|retrying)/.test(l))
      .slice(0, 8)
      .join(" | ");
    say(size, "a step threw", log);
    await page.screenshot({ path: `${out}/${w}-threw.png` }).catch((shot) => say(size, "no screenshot of the throw", String(shot)));
    // What moves when a tap finds its element "not stable": More's box, the bar's and the seen part, 10 frames.
    const moves = await page.evaluate(
      () =>
        new Promise((done) => {
          const seen = new Set();
          const bar = document.querySelector("pointer-overlay").shadowRoot.querySelector(".bar");
          let frames = 0;
          const step = () => {
            const m = bar.querySelector("button.more-toggle")?.getBoundingClientRect();
            const v = window.visualViewport;
            seen.add(`more ${m?.x.toFixed(1)},${m?.y.toFixed(1)} bar ${bar.getBoundingClientRect().width.toFixed(1)} seen ${v?.offsetLeft.toFixed(1)},${v?.offsetTop.toFixed(1)} ${v?.width.toFixed(1)}×${v?.height.toFixed(1)} @${v?.scale.toFixed(3)}`);
            if (++frames < 10) requestAnimationFrame(step);
            else done([...seen]);
          };
          requestAnimationFrame(step);
        }),
    );
    console.log(`${size} after the throw, 10 frames: ${moves.join(" / ")}`);
  });
  await context.close();
}
for (const pass of [desktopColumn, menusFit]) await pass({ open, say, print, out, CELL, CARET });
await browser.close();
console.log(`row cell widths seen (data-name: px): ${JSON.stringify(recorded)}`);
if (process.env.GITHUB_ACTIONS) for (const p of problems) console.log(`::error title=narrow bar::${p}`);
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join("\n")}` : "all checks passed");
if (problems.length) process.exit(1);
