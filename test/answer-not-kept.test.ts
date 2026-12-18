// @vitest-environment happy-dom
// S129 acceptance 1b: an answer that named no file is not kept. A page whose React has not
// hydrated yet says nothing about every element on it (measured: 0 of 102 at DOM ready, 102 of 103
// a second later, docs/server-markup-measurement.md); keeping that first answer for the life of the
// page is what left the owner one row reading add-host.tsx:29 beside markup reading nothing.
import { describe, expect, it } from "vitest";
import { componentOf } from "../src/source/client";
import { ANSWER, ASK, type Answer, type Ask, PROBE_ATTR, readMessage } from "../src/source/protocol";
import type { ComponentInfo } from "../src/bundle/types";

const silent: ComponentInfo = { framework: "none", chain: [], where: { kind: "silent" } };
const found: ComponentInfo = {
  framework: "react",
  chain: ["SiteHeader"],
  where: { kind: "found", source: { file: "src/feature/site/ui/SiteHeader.tsx", line: 25 } },
};

/** The route's own page file, read from the payload the page still holds: true for the route, not
 *  proven for this element — an element in the layout would be named `page.tsx` by it. */
const fromPayload: ComponentInfo = {
  framework: "react",
  chain: [],
  where: { kind: "found", source: { file: "src/app/(site)/page.tsx", region: "page" } },
};
/** The segment walked from the element's own fiber: its own, and settled. */
const ownSegment: ComponentInfo = {
  framework: "react",
  chain: [],
  where: { kind: "found", source: { file: "src/app/(site)/layout.tsx", region: "route" } },
};

/** A page that answers the probe: the first ask gets `answers[0]`, the next `answers[1]`, and so on
 *  — what a page does while React hydrates under it. */
function pageAnswering(answers: ComponentInfo[]): () => void {
  let asked = 0;
  const onAsk = (event: Event) => {
    const ask = readMessage<Ask>(event);
    if (ask === null || ask instanceof Error) return;
    const info = answers[Math.min(asked++, answers.length - 1)] ?? silent;
    const reply: Answer = { id: ask.id, info };
    window.dispatchEvent(new CustomEvent(ANSWER, { detail: JSON.stringify(reply) }));
  };
  window.addEventListener(ASK, onAsk);
  return () => window.removeEventListener(ASK, onAsk);
}

describe("what the extension's side keeps", () => {
  it("asks again after an answer that named no file, with no reload", async () => {
    const stop = pageAnswering([silent, found]);
    const el = document.createElement("header");
    document.body.append(el);

    expect(await componentOf(el)).toEqual(silent);
    // The same element, a moment later: React has hydrated it by now.
    expect(await componentOf(el)).toEqual(found);
    stop();
  });

  it("keeps an answer that named a file: one ask, one answer, for good", async () => {
    const stop = pageAnswering([found, silent]);
    const el = document.createElement("main");
    document.body.append(el);

    expect(await componentOf(el)).toEqual(found);
    expect(await componentOf(el)).toEqual(found);
    stop();
  });

  it("asks again after a reason, too: a reason is the page's state, not the element's truth", async () => {
    const reason: ComponentInfo = { framework: "react", chain: [], where: { kind: "unknown", why: "no dev info" } };
    const stop = pageAnswering([reason, found]);
    const el = document.createElement("section");
    document.body.append(el);

    expect(await componentOf(el)).toEqual(reason);
    expect(await componentOf(el)).toEqual(found);
    stop();
  });

  it("asks again after a route file read from the payload: that file is the route's, not this element's", async () => {
    const stop = pageAnswering([fromPayload, ownSegment]);
    const el = document.createElement("nav");
    document.body.append(el);

    expect(await componentOf(el)).toEqual(fromPayload);
    // Hydrated by now, the element's own segment is the layout — not the page file the payload named.
    expect(await componentOf(el)).toEqual(ownSegment);
    stop();
  });

  it("keeps the segment walked from the element's own fiber: that one is the element's own", async () => {
    const stop = pageAnswering([ownSegment, silent]);
    const el = document.createElement("aside");
    document.body.append(el);

    expect(await componentOf(el)).toEqual(ownSegment);
    expect(await componentOf(el)).toEqual(ownSegment);
    stop();
  });

  it("leaves no mark of its own on the element it asked about", async () => {
    const stop = pageAnswering([found]);
    const el = document.createElement("p");
    document.body.append(el);

    await componentOf(el);
    expect(el.hasAttribute(PROBE_ATTR)).toBe(false);
    stop();
  });
});
