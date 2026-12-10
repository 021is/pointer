// narrow-check.mjs's pass for the bar's ▾ menus (Edvard, 2026-12-10, his picture of a vertical bar
// on a phone: Copy's menu ran off the bottom, "Picture only" cut). On a 390×844 phone and a short
// 1440×700 laptop, in a row and in a column moved to the left edge as in his picture, each ▾ the
// bar shows (Pen's, Copy's at the bar's end, a column's colours) is opened and its menu must be
// wholly on the seen part of the screen. The helpers (open, say, print, out) are narrow-check.mjs's.

import { touchDrag } from "./touch-drag.mjs";

const SIZES = [
  [390, 844, true],
  [1440, 700, false],
];
const OPENERS = [
  // Where the bar shows them, in a group or at its top level; one in the closed sheet is not shown.
  ["Pen's ▾", ".bar .drawgroup > button.caret", ".drawmenu"],
  ["Copy's ▾", ".bar .copygroup > button.caret", ".copygroup .menu"],
  ["the colours", ".bar .colors > button.current", ".colormenu"],
];

/** `sel`'s box in the seen part (the visual viewport), or null when it is not shown. */
const boxOf = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector("pointer-overlay").shadowRoot.querySelector(s);
    if (!el || el.getClientRects().length === 0 || getComputedStyle(el).visibility === "hidden") return null;
    const b = el.getBoundingClientRect();
    const v = window.visualViewport;
    return { x: b.left - v.offsetLeft, y: b.top - v.offsetTop, w: b.width, h: b.height, vw: v.width, vh: v.height };
  }, sel);

export async function menusFit({ open, say, print, out }) {
  for (const [w, h, phone] of SIZES) {
    const { context, page } = await open(w, h, phone);
    const press = async (sel) => {
      const b = await boxOf(page, sel);
      if (!b) return false;
      const at = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
      if (phone) await page.touchscreen.tap(at.x, at.y);
      else await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(150);
      return true;
    };
    const check = async (dir) => {
      const size = `${w}×${h} ${dir}`;
      const seen = [];
      for (const [name, opener, menu] of OPENERS) {
        if (!(await press(opener))) continue;
        const m = await boxOf(page, menu);
        if (!m) say(size, name, "the menu did not open");
        else if (m.x < -0.5 || m.y < -0.5 || m.x + m.w > m.vw + 0.5 || m.y + m.h > m.vh + 0.5)
          say(size, name, `the menu runs off the screen: ${m.x.toFixed(0)},${m.y.toFixed(0)} – ${(m.x + m.w).toFixed(0)},${(m.y + m.h).toFixed(0)} in ${m.vw}×${m.vh}`);
        else seen.push(name);
        await page.screenshot({ path: `${out}/${w}x${h}-${dir}-menu-${seen.length}.png` });
        await press(opener);
      }
      print(`${size}: menus on the screen: ${seen.join(", ") || "none"}`);
    };
    try {
      await check("row");
      if (!(await press(".bar > button.turn"))) {
        await press(".bar > button.more-toggle");
        await press(".sheet-head button.turn");
      }
      // Moved to the left edge, as in his picture: the menus open to the right, Copy's at the bottom.
      const grip = await boxOf(page, ".bar > .grip");
      if (!grip) throw new Error("no grip on the column");
      const from = { x: grip.x + grip.w / 2, y: grip.y + grip.h / 2 };
      const to = { x: 30, y: from.y };
      if (phone) await touchDrag(context, page, from, to);
      else {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 10 });
        await page.mouse.up();
      }
      await page.waitForTimeout(150);
      await check("column-left");
    } catch (err) {
      say(`${w}×${h}`, "a step threw", String(err?.message ?? err).split("\n")[0]);
    }
    await context.close();
  }
}
