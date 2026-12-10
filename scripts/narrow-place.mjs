// narrow-check.mjs's steps for the bar's place (S59, src/ui/place.ts), at each size: a finger
// drags the bar by its grip to a corner (the page must not scroll), its sheet opens on the screen,
// Turn lays it out vertical and back, and a double tap on the grip puts it back where it docks.
// The helpers (say, print, centre, tap, expectOpen, out) are narrow-check.mjs's own.

/** A finger dragging the bar by its grip to a point, in steps, as device mode sends touches. It rests
 *  there before it lifts, as a person's does: lifted at speed, Chrome takes the drag for a flick
 *  and spends the next tap on stopping it (no click; 3 runs of 3 at 390 px, 2026-12-10). */
async function dragGrip(context, page, centre, to) {
  const from = await centre(page, ".bar > .grip");
  if (!from) throw new Error("no grip in the row");
  const cdp = await context.newCDPSession(page);
  const at = (t) => [{ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 10) });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(40);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(1) });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** The bar's and the open sheet's boxes in the seen part, its way, and how far the page scrolled. */
const placeOf = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("pointer-overlay").shadowRoot;
    const v = window.visualViewport;
    const box = (el) => {
      if (!el || el.getClientRects().length === 0) return null;
      const b = el.getBoundingClientRect();
      return { left: b.left - v.offsetLeft, top: b.top - v.offsetTop, right: b.right - v.offsetLeft, bottom: b.bottom - v.offsetTop, width: b.width, height: b.height };
    };
    const bar = root.querySelector(".bar");
    return { bar: box(bar), sheet: box(root.querySelector(".sheet")), dir: bar.dataset.dir, placed: "placed" in bar.dataset, scrolled: scrollY, view: { width: v.width, height: v.height } };
  });

export async function moveAndTurn({ context, page, size, w, say, print, centre, tap, expectOpen, out }) {
  /** A box wholly on the screen, else a problem named with its step. */
  const onScreen = (step, what, b, view) => {
    if (!b) return say(size, step, `no ${what}`);
    if (b.left < -0.5 || b.top < -0.5 || b.right > view.width + 0.5 || b.bottom > view.height + 0.5)
      say(size, step, `${what} off the screen: ${b.left.toFixed(0)},${b.top.toFixed(0)} – ${b.right.toFixed(0)},${b.bottom.toFixed(0)}`);
  };
  const more = async (step) => {
    await tap(page, "button.more-toggle");
    return expectOpen(page, true, size, step);
  };
  const before = (await placeOf(page)).scrolled;
  await dragGrip(context, page, centre, { x: 0, y: 0 });
  let p = await placeOf(page);
  onScreen("dragged to a corner", "the bar", p.bar, p.view);
  if (!p.placed || p.bar.left > 8 || p.bar.top > 8) say(size, "dragged to a corner", `the bar is at ${p.bar.left.toFixed(0)},${p.bar.top.toFixed(0)}`);
  if (p.scrolled !== before) say(size, "dragged to a corner", `the drag scrolled the page by ${p.scrolled - before} px`);
  await page.screenshot({ path: `${out}/${w}-p-corner.png` });
  // Chrome makes no click of a tap just after a drag's end (narrow-check.mjs, dragDown): a person
  // lifts the finger first, the robot waits 500 ms.
  await page.waitForTimeout(500);
  if (!(await more("More in the corner"))) return false;
  p = await placeOf(page);
  onScreen("More in the corner", "the sheet", p.sheet, p.view);
  await page.screenshot({ path: `${out}/${w}-p-corner-sheet.png` });
  await tap(page, ".sheet-head button.turn");
  if (!(await expectOpen(page, false, size, "Turn"))) return false;
  p = await placeOf(page);
  if (p.dir !== "column" || p.bar.height <= p.bar.width) say(size, "Turn", `the bar is not vertical (${p.dir}, ${p.bar.width.toFixed(0)}×${p.bar.height.toFixed(0)})`);
  onScreen("Turn", "the bar", p.bar, p.view);
  if (!(await more("More in a column"))) return false;
  p = await placeOf(page);
  onScreen("More in a column", "the sheet", p.sheet, p.view);
  await page.screenshot({ path: `${out}/${w}-p-column-sheet.png` });
  await tap(page, ".sheet-head button.turn");
  if (!(await expectOpen(page, false, size, "Turn back"))) return false;
  if ((await placeOf(page)).dir !== "row") say(size, "Turn back", "the bar did not turn back");
  // Clear of Chrome's double-tap timeout, then two quick taps on the grip.
  await page.waitForTimeout(500);
  const grip = await centre(page, ".bar > .grip");
  await page.touchscreen.tap(grip.x, grip.y);
  await page.waitForTimeout(80);
  await page.touchscreen.tap(grip.x, grip.y);
  await page.waitForTimeout(100);
  p = await placeOf(page);
  if (p.placed) say(size, "a double tap on the grip", "the bar stayed where it was dragged");
  onScreen("a double tap on the grip", "the bar", p.bar, p.view);
  print(`${size} moved, turned and put back`);
  await page.waitForTimeout(500);
  return true;
}
