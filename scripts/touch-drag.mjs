// One finger dragging on a page in Chromium's device mode, by touch events as device mode sends
// them: used by narrow-check.mjs (the sheet dragged down by its handle) and narrow-place.mjs (the
// bar dragged by its grip).

/** A finger pressed at `from`, moved to `to` in ten steps, and resting there before it lifts, as a
 *  person's does: lifted at speed, Chrome takes the drag for a flick and spends the next tap on
 *  stopping it (no click; 3 runs of 3 at 390 px, 2026-12-10). Points are in the seen part. */
export async function touchDrag(context, page, from, to) {
  const cdp = await context.newCDPSession(page);
  const at = (t) => [{ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 10) });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(40);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(1) });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
