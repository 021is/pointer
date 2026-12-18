// @vitest-environment happy-dom
// S129: the 1.5 s wait belongs to the hydration window and to nothing else. Server-rendered markup
// carries no fiber until React hydrates it (measured 263–995 ms on Next 16), which is worth waiting
// out; but an element that has no fiber on an already-hydrated page — a canvas another library drew,
// a node in a portal — will never grow one, and waiting for it would be paid again on every hover,
// because an answer that named no file of this element's own is never kept (client.ts).
//
// What tells the two apart, measured in Chromium 161.0.8219.4 on the owner's own Next 16 dev page:
// at DOM ready `document` carries no `__reactContainer$…` key and 0 of 111 elements have a fiber;
// 400 ms later `document` carries exactly one and 104 of 112 do. Only Next's own dev overlay root
// (`<nextjs-portal>`) carries one before that, and on a page whose client chunks never arrive
// nothing carries one at all.
import { afterEach, describe, expect, it } from "vitest";
import { describeComponent } from "../src/source/frameworks";

const PAYLOAD = '52:["$","$L2a","c-page",{"type":"page","pagePath":"(site)/page.tsx"}]\n';

function payloadScript(): void {
  const script = document.createElement("script");
  script.textContent = `self.__next_f.push([1,"${PAYLOAD.replace(/"/g, '\\"')}"])`;
  document.body.append(script);
}

/** React puts its root container's fiber on the node the app was mounted into: `document` itself
 *  for an app-router page. */
function hydrate(): void {
  Object.defineProperty(document, "__reactContainer$tower", { value: { tag: 3 }, configurable: true, enumerable: true });
}

afterEach(() => {
  document.body.replaceChildren();
  if ("__reactContainer$tower" in document) Reflect.deleteProperty(document, "__reactContainer$tower");
});

describe("the wait for a fiber", () => {
  it("is not paid at all once the page has hydrated: the element simply has no fiber", async () => {
    payloadScript();
    hydrate();
    const canvas = document.createElement("canvas");
    document.body.append(canvas);

    const started = Date.now();
    const info = await describeComponent(canvas);
    const took = Date.now() - started;

    // The route's page file is still the honest region-level answer; what must not happen is the
    // 1.5 s spent finding out, on every hover, for an element that cannot hydrate.
    expect(info.where).toEqual({ kind: "found", source: { file: "(site)/page.tsx", region: "page" } });
    expect(took).toBeLessThan(300);
  });

  it("is still paid while the page is server-rendered markup: that fiber is on its way", async () => {
    payloadScript();
    const el = document.createElement("section");
    document.body.append(el);

    const started = Date.now();
    await describeComponent(el);
    const took = Date.now() - started;

    expect(took).toBeGreaterThan(1000);
  });
});
