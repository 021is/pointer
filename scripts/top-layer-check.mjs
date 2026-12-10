// Pointer above what a page puts in the browser's top layer (S59, src/ui/top-layer.ts), checked in
// Chromium where a unit test cannot: hit-testing, focus and the top layer's order. On a test page
// a <dialog> opened with showModal() (its field focused) and a popover over the bar: the bar must be
// what a press there hits, a click on it must work, the dialog must stay open and its field keep
// the focus; closed, the bar is back on the page. It prints one line per step, each problem the
// moment it is found, and exits 1 on any. CI runs it (.github/workflows/check.yml).
// Usage: node scripts/top-layer-check.mjs <playwright-core/index.mjs> [--chromium=<path>]
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [pw, ...flags] = process.argv.slice(2);
if (!pw) throw new Error("usage: node scripts/top-layer-check.mjs <playwright-core/index.mjs> [--chromium=<path>]");
const executablePath = flags.find((f) => f.startsWith("--chromium="))?.slice("--chromium=".length);
const { chromium } = await import(pathToFileURL(resolve(pw)).href);

// A page of the test's own, served at a made-up origin: no dev server needed.
const URL = "http://top-layer.test/";
const PAGE = `<!doctype html><title>top layer</title>
<dialog id="modal"><label>Name <input id="field" autofocus></label></dialog>
<div id="pop" popover="manual" style="inset:0;width:100vw;height:100vh;margin:0;background:#0003">a popover over all</div>`;

const problems = [];
const say = (step, msg) => {
  problems.push(`${step}: ${msg}`);
  console.log(`PROBLEM ${step}: ${msg}`);
};

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.route(URL, (r) => r.fulfill({ contentType: "text/html", body: PAGE }));
await page.goto(URL);
// The worker, stubbed as narrow-check.mjs does: nothing kept.
await page.evaluate(() => {
  window.chrome = { runtime: { sendMessage: async () => ({ ok: true, saved: null, place: null }) } };
});
await page.addScriptTag({ path: "dist/content.js" });
await page.waitForTimeout(250);

// Crop: a tool not chosen when Pointer opens (Comment is), so a click that works changes it.
const CROP = 'button[aria-label^="Crop"]';
/** Where the bar's Crop button is, what a press there hits, the host's parent, the focus. */
const look = () =>
  page.evaluate((sel) => {
    const host = document.querySelector("pointer-overlay");
    const b = host.shadowRoot.querySelector(sel).getBoundingClientRect();
    const at = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const hit = document.elementFromPoint(at.x, at.y);
    const parent = host.parentElement?.id || host.parentElement?.localName || "none";
    return { at, hitsBar: hit === host, parent, focus: document.activeElement?.id ?? "", open: document.getElementById("modal").open };
  }, CROP);

/** A click on Crop by the mouse, as a person's: chosen afterwards, or a problem. */
async function clickCrop(step) {
  // The bar may still be settling its layout: press only once Crop stands still for 50 ms.
  let before = await look();
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(50);
    const now = await look();
    const still = now.at.x === before.at.x && now.at.y === before.at.y;
    before = now;
    if (still) break;
  }
  if (!before.hitsBar) say(step, "a press on the bar hits the page, not Pointer");
  await page.mouse.click(before.at.x, before.at.y);
  const lit = await page
    .waitForFunction((sel) => document.querySelector("pointer-overlay").shadowRoot.querySelector(sel).getAttribute("aria-pressed") === "true", CROP, { timeout: 1000 })
    .then(() => true, () => false);
  if (!lit) say(step, "a click on Crop did not choose it");
  return look();
}

await page.evaluate(() => document.getElementById("modal").showModal());
await page.waitForTimeout(100);
let seen = await look();
if (seen.parent !== "modal") say("showModal", `the bar lives in ${seen.parent}, not in the open dialog`);
if (seen.focus !== "field") say("showModal", `the dialog's field lost the focus to ${seen.focus || "nothing"}`);
seen = await clickCrop("over the modal dialog");
if (!seen.open) say("over the modal dialog", "the click closed the page's dialog");
console.log(`over a modal dialog: in ${seen.parent}, hit ${seen.hitsBar}, dialog open ${seen.open}`);

await page.evaluate(() => document.getElementById("pop").showPopover());
await page.waitForTimeout(100);
seen = await look();
if (!seen.hitsBar) say("a popover opened over the dialog", "the popover covers the bar");
console.log(`a popover over it: hit ${seen.hitsBar}`);

await page.evaluate(() => {
  document.getElementById("pop").hidePopover();
  document.getElementById("modal").close();
});
await page.waitForTimeout(100);
seen = await look();
if (seen.parent !== "html") say("dialog closed", `the bar stayed in ${seen.parent}`);
if (!seen.hitsBar) say("dialog closed", "a press on the bar hits the page");
console.log(`closed: back in ${seen.parent}, hit ${seen.hitsBar}`);

await browser.close();
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join("\n")}` : "all checks passed");
if (problems.length) process.exit(1);
