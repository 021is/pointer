// What Pointer answers for every element of a live page, right after `load` and again once the
// page has hydrated: the before-and-after counts S129 rests on (docs/server-markup-measurement.md).
// Never jsdom: a fiber only exists in a real browser, and the whole question here is timing.
// Usage: node scripts/server-markup-check.mjs <playwright-core/index.mjs> [--chromium=<path>]
//        [--settle=<ms>] [--least-found=<percent>] [--frozen] <url> [<url> …]
// Each URL is asked twice: the moment the DOM is ready (before React hydrates: the window the whole
// spec is about) and again once it has settled. `--frozen` adds a pass with the client chunks
// refused, which holds a page in server-rendered markup for good.
// Prints one block per URL and exits 1 when a page answers nothing at all after it has settled, or
// when less of it is named than `--least-found` asks for.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const [pw, ...rest] = args;
if (!pw) throw new Error("usage: node scripts/server-markup-check.mjs <playwright-core/index.mjs> [--chromium=<path>] [--settle=<ms>] <url> …");
const flag = (name) => rest.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);
const urls = rest.filter((f) => !f.startsWith("--"));
if (!urls.length) throw new Error("no url to measure");
const settle = Number(flag("settle") ?? 6000);
// How much of the page must carry its file and line after it has settled, as a percentage. Only
// given where the page is known to be a dev build (CI runs it on the demo app).
const least = flag("least-found") === undefined ? null : Number(flag("least-found"));
const executablePath = flag("chromium");
// A path, absolute or relative to here, never a package name ("node_modules/…" would be one).
const { chromium } = await import(pathToFileURL(resolve(pw)).href);

/** Asks the probe about every element of the body, one at a time, and tallies the answers. */
const ASK_ALL = async (page) =>
  page.evaluate(async () => {
    const skip = /^(script|style|link|template|noscript)$/i;
    const els = [...document.body.querySelectorAll("*")].filter((e) => !skip.test(e.tagName));
    const ask = (el, id) =>
      new Promise((done) => {
        const onDone = (ev) => {
          const reply = JSON.parse(ev.detail);
          if (reply.id !== id) return;
          window.removeEventListener("pointer:probe:done", onDone);
          done(reply.info);
        };
        window.addEventListener("pointer:probe:done", onDone);
        el.setAttribute("data-pointer-probe", id);
        window.dispatchEvent(new CustomEvent("pointer:probe", { detail: JSON.stringify({ id }) }));
        setTimeout(() => {
          window.removeEventListener("pointer:probe:done", onDone);
          done({ framework: "none", chain: [], where: { kind: "unknown", why: "the page did not answer in time" } });
        }, 8000);
      });
    const rows = [];
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const info = await ask(el, `check${i}`);
      el.removeAttribute("data-pointer-probe");
      rows.push({
        tag: el.tagName.toLowerCase(),
        fiber: Object.keys(el).some((k) => k.startsWith("__reactFiber$")),
        framework: info.framework,
        kind: info.where.kind,
        why: info.where.why ?? "",
        file: info.where.source?.file ?? "",
        line: info.where.source?.line ?? "",
      });
    }
    return rows;
  });

const tally = (rows) => {
  const by = new Map();
  for (const r of rows) {
    const key = `${r.framework}/${r.kind}${r.why ? `: ${r.why}` : ""}`;
    by.set(key, (by.get(key) ?? 0) + 1);
  }
  return [...by].sort((a, b) => b[1] - a[1]);
};

const say = (label, rows) => {
  console.log(`  ${label}: ${rows.length} elements, ${rows.filter((r) => r.fiber).length} with a fiber`);
  for (const [kind, n] of tally(rows)) console.log(`    ${String(n).padStart(4)} × ${kind}`);
  const named = rows.filter((r) => r.kind === "found").slice(0, 3);
  for (const r of named) console.log(`         e.g. ${r.tag} → ${r.file}${r.line ? `:${r.line}` : " (no line)"}`);
};

const browser = await chromium.launch(executablePath ? { executablePath } : {});
let bad = 0;

/** True when the page itself says React is on it, however little the node says. */
const isReact = (page) =>
  page.evaluate(
    () =>
      Object.keys(document).some((k) => k.startsWith("__reactContainer$")) ||
      !!window.next?.version ||
      [...document.querySelectorAll("script")].some((s) => !s.src && s.textContent.includes("__next_f.push")),
  );

async function measure(url, { frozen }) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  if (frozen) await page.route("**/_next/static/**/*.js", (route) => route.abort());
  const started = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.addScriptTag({ path: "dist/probe.js" });
  console.log(`\n=== ${url}${frozen ? " (client chunks refused)" : ""} (DOM ready at ${Date.now() - started} ms)`);
  say("the moment the DOM is ready", await ASK_ALL(page));
  await page.waitForTimeout(settle);
  const late = await ASK_ALL(page);
  say(`after +${settle} ms`, late);
  // On a page known to be a dev build, how much of it is named is the check: CI runs the demo app,
  // where 81 of 82 elements carry their file and line, and a break in the fiber path shows up here
  // as a share that fell.
  if (least !== null && late.length) {
    const found = late.filter((r) => r.kind === "found").length;
    const share = Math.round((found / late.length) * 100);
    console.log(`    named: ${found} of ${late.length} (${share}%), at least ${least}% asked for`);
    if (share < least) {
      console.log(`    PROBLEM: only ${share}% of the page was named`);
      bad++;
    }
  }
  // A page where nothing at all is named and nothing says why is the gap S129 is about.
  if (late.length && late.every((r) => r.kind === "silent")) {
    if (await isReact(page)) {
      console.log("    PROBLEM: the page is React and every element answered nothing");
      bad++;
    } else {
      console.log("    (no framework on this page: silent is right)");
    }
  }
  await page.close();
}

for (const url of urls) {
  await measure(url, { frozen: false });
  if (rest.includes("--frozen")) await measure(url, { frozen: true });
}
await browser.close();
process.exit(bad ? 1 : 0);
