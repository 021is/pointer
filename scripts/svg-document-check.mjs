// Pointer on a standalone SVG opened in the browser (S130), checked in Chromium where a unit test
// cannot: an `.svg` document is XML, not HTML. Its root IS `<svg>` and it has no `<body>`, and
// `document.createElement("div")` there makes a namespace-less element with no `style`, no
// `attachShadow` and a `<style>` whose `sheet` is null — which is why Pointer drew nothing on such
// a page until `src/shared/html.ts`. happy-dom has only HTML documents, so every unit test of that
// passes whether the fix is there or not; this is the test of its real output.
// It opens an SVG document, injects the built content script the way Chrome's own
// `chrome.scripting.executeScript` does (the code itself, never a <script> element, which an XML
// document would not run), and checks the bar is really there: in the top layer over the drawing,
// laid out, styled, and what a press at its middle hits. One line per step, each problem the moment
// it is found, exit 1 on any. CI runs it (.github/workflows/check.yml).
// Usage: node scripts/svg-document-check.mjs <playwright-core/index.mjs> [--chromium=<path>]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [pw, ...flags] = process.argv.slice(2);
if (!pw) throw new Error("usage: node scripts/svg-document-check.mjs <playwright-core/index.mjs> [--chromium=<path>]");
const executablePath = flags.find((f) => f.startsWith("--chromium="))?.slice("--chromium=".length);
const { chromium } = await import(pathToFileURL(resolve(pw)).href);

// A drawing of the test's own, served as image/svg+xml at a made-up origin: a real XML document,
// no dev server needed. A <title> is what a drawing gives a shape its name by (src/pick/hooks.ts).
const URL = "http://svg-document.test/logo.svg";
const PAGE = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <title>A test drawing</title>
  <rect id="plate" x="20" y="20" width="360" height="260" fill="#0ea5a4"/>
  <circle id="dot" cx="200" cy="150" r="60" fill="#fff"><title>The dot</title></circle>
</svg>`;

const problems = [];
const say = (step, msg) => {
  problems.push(`${step}: ${msg}`);
  console.log(`PROBLEM ${step}: ${msg}`);
};

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.route(URL, (r) => r.fulfill({ contentType: "image/svg+xml", body: PAGE }));
await page.goto(URL);

// The document really is the kind this check is about: XML, its root the drawing itself.
const doc = await page.evaluate(() => ({
  root: document.documentElement.localName,
  hasBody: !!document.body,
  xml: document.contentType,
}));
if (doc.root !== "svg" || doc.hasBody) say("the page", `an SVG document was expected, got root <${doc.root}>, body ${doc.hasBody}`);
console.log(`the page: <${doc.root}> root, ${doc.xml}, body ${doc.hasBody}`);

// The worker, stubbed as the other checks do: nothing kept.
await page.evaluate(() => {
  window.chrome = { runtime: { sendMessage: async () => ({ ok: true, saved: null, place: null }) } };
});
// Chrome runs the content script's code, not a <script> element: in an XML document an appended
// `document.createElement("script")` never runs at all, so injecting that way would test nothing.
const threw = await page.evaluate(readFileSync("dist/content.js", "utf8")).then(
  () => "",
  (err) => String(err).split("\n")[0],
);
// Before src/shared/html.ts this threw here: `Cannot set properties of undefined (setting
// 'cssText')` — an element made in no namespace has no `style` at all.
if (threw) say("injecting", `the content script threw in an XML document: ${threw}`);
await page.waitForTimeout(400);

const bar = await page.evaluate(() => {
  const host = document.querySelector("pointer-overlay");
  if (!host) return { host: false };
  const shadow = !!host.shadowRoot;
  const toolbar = host.shadowRoot?.querySelector('[role="toolbar"], .bar, .toolbar');
  const box = toolbar?.getBoundingClientRect();
  const button = host.shadowRoot?.querySelector("button");
  const buttonBox = button?.getBoundingClientRect();
  // The bar's own frosted-dark background (a gradient, src/ui/css.ts): a <style> made in no
  // namespace has a null `sheet`, so nothing in the shadow root would be painted at all.
  const styled = toolbar ? getComputedStyle(toolbar).backgroundImage : "";
  const at = box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
  return {
    host: true,
    shadow,
    parent: host.parentElement?.localName ?? "none",
    display: getComputedStyle(host).display,
    box: box ? { w: Math.round(box.width), h: Math.round(box.height), top: Math.round(box.top) } : null,
    buttonW: buttonBox ? Math.round(buttonBox.width) : 0,
    styled,
    hitsBar: at ? document.elementFromPoint(at.x, at.y) === host : false,
    buttons: host.shadowRoot?.querySelectorAll("button").length ?? 0,
  };
});

if (!bar.host) say("the bar", "nothing of Pointer is in the document: no <pointer-overlay>");
else {
  if (!bar.shadow) say("the bar", "the host has no shadow root: its element was made in no namespace");
  if (bar.display === "inline") say("the bar", "the host is display:inline — a namespace-less element takes no style");
  if (!bar.box || bar.box.w < 200 || bar.box.h < 20) say("the bar", `the bar has no size of its own: ${JSON.stringify(bar.box)}`);
  if (bar.buttons < 5) say("the bar", `only ${bar.buttons} buttons in the bar`);
  if (bar.buttonW < 20) say("the bar", `its buttons are ${bar.buttonW}px wide: the shadow root's <style> never applied`);
  if (!bar.styled.includes("gradient")) say("the bar", `the bar is not painted (background ${bar.styled || "none"}): the shadow root's <style> never applied`);
  if (!bar.hitsBar) say("the bar", "a press at the middle of the bar hits the drawing, not Pointer");
  console.log(`the bar: in <${bar.parent}>, ${bar.display}, ${JSON.stringify(bar.box)}, ${bar.buttons} buttons, ${bar.styled}, hit ${bar.hitsBar}`);
}

// What the picture an agent gets would show: the bar drawn over the SVG, at the size a person sees.
await page.screenshot({ path: `${process.env.RUNNER_TEMP ?? "/tmp"}/pointer-svg-document.png` });

await browser.close();
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join("\n")}` : "all checks passed");
if (problems.length) process.exit(1);
