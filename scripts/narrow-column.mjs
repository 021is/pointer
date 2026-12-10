// narrow-check.mjs's pass for the vertical bar on a desktop screen (S59; Edvard, 2026-12-10: "I
// can't see the all tools when is vertical"): at 1440×900 and at a short laptop's 1440×700, with a
// mouse, Turn lays the bar out as the compact column. It must be wholly on the screen, slim (one
// cell and its frame wide), never taller than the seen height, with Copy and More in it and every
// cell at least CELL px (a ▾ under its tool CARET px tall); the colours open beside it on the
// screen, and so does More's sheet. The helpers (open, say, print, out, CELL, CARET) are
// narrow-check.mjs's own.

const SIZES = [
  [1440, 900],
  [1440, 700],
];

/** The bar, its row's buttons, the open colour menu and sheet, as boxes on the screen. */
const look = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("pointer-overlay").shadowRoot;
    const bar = root.querySelector(".bar");
    const box = (el) => {
      if (!el || el.getClientRects().length === 0) return null;
      const b = el.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height };
    };
    const buttons = [...bar.querySelectorAll("button")]
      .filter((b) => b.getClientRects().length > 0 && !b.closest(".sheet, .menu, .colormenu"))
      .map((b) => ({ name: b.dataset.name, caret: b.classList.contains("caret"), box: box(b) }));
    return { dir: bar.dataset.dir, bar: box(bar), buttons, colors: box(root.querySelector(".colormenu")), sheet: box(root.querySelector(".sheet")) };
  });

export async function desktopColumn({ open, say, print, out, CELL, CARET }) {
  for (const [w, h] of SIZES) {
    const size = `${w}×${h} column`;
    const { context, page } = await open(w, h, false);
    const onScreen = (step, what, b) => {
      if (!b) return say(size, step, `no ${what}`);
      if (b.left < -0.5 || b.top < -0.5 || b.right > w + 0.5 || b.bottom > h + 0.5)
        say(size, step, `${what} off the screen: ${b.left.toFixed(0)},${b.top.toFixed(0)} – ${b.right.toFixed(0)},${b.bottom.toFixed(0)}`);
    };
    const click = async (sel) => {
      const b = await page.locator(`pointer-overlay >> css=${sel}`).first().boundingBox();
      if (!b) throw new Error(`nothing to click at ${sel}`);
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(150);
    };
    try {
      await click(".bar > button.turn");
      let m = await look(page);
      if (m.dir !== "column") say(size, "Turn", `the bar is ${m.dir}, not a column`);
      onScreen("Turn", "the bar", m.bar);
      if (m.bar.width > CELL + 8.5) say(size, "Turn", `the column is ${m.bar.width.toFixed(0)} px wide, not slim`);
      if (m.bar.height > h - 8 + 0.5) say(size, "Turn", `the column is ${m.bar.height.toFixed(0)} px tall in a ${h} px screen`);
      for (const name of ["Copy", "More"]) if (!m.buttons.some((b) => b.name === name)) say(size, "Turn", `no ${name} in the column`);
      for (const b of m.buttons) {
        const small = b.caret ? b.box.width < CELL - 0.01 || b.box.height < CARET - 0.01 : Math.min(b.box.width, b.box.height) < CELL - 0.01;
        if (small) say(size, "Turn", `${b.name} target ${b.box.width.toFixed(1)}×${b.box.height.toFixed(1)}`);
      }
      await page.screenshot({ path: `${out}/${w}x${h}-column.png` });
      await click(".bar > .colors > button.current");
      m = await look(page);
      onScreen("the colours", "the colour menu", m.colors);
      if (m.colors && m.colors.right > m.bar.left + 0.5) say(size, "the colours", "the colour menu is not beside the bar, toward the room");
      await page.screenshot({ path: `${out}/${w}x${h}-column-colors.png` });
      await click(".colormenu button.swatch");
      await click(".bar > button.more-toggle");
      m = await look(page);
      onScreen("More", "the sheet", m.sheet);
      if (m.sheet && m.sheet.right > m.bar.left + 0.5) say(size, "More", "the sheet is not beside the bar, toward the room");
      await page.screenshot({ path: `${out}/${w}x${h}-column-sheet.png` });
      print(`${size}: ${m.bar.width.toFixed(0)}×${m.bar.height.toFixed(0)} [${m.buttons.map((b) => b.name).join(" ")}]`);
    } catch (err) {
      say(size, "a step threw", String(err?.message ?? err).split("\n")[0]);
    }
    await context.close();
  }
}
