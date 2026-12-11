// The find line: any agent, on any site, finds each mark's code at once, surest first. Cases from
// the DanceClub plane's feedback on real pastes: a shared Button named first was noise, the
// feature card that renders it is what it needed; a production site gives no file at all.
// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { codePart, findLine, isPrimitive } from "../src/bundle/find";
import type { ComponentInfo, ElementInfo } from "../src/bundle/types";
import { containerOf, nameOf, roleOf, stableId, testIdOf } from "../src/pick/hooks";

const el = (more: Partial<ElementInfo> = {}): ElementInfo => ({ selector: "div.card > button", tag: "button", size: { w: 80, h: 32 }, ...more });
const react = (chain: string[], file: string, line: number, usedAt?: { file: string; line: number }): ComponentInfo => ({
  framework: "react",
  chain,
  where: { kind: "found", source: { file, line }, usedAt },
});

describe("the app's own component first, never a library primitive", () => {
  it("a Button in the app's card: the card's file:line leads, the Button after it", () => {
    const c = react(["Button", "SideCard", "EventsPage"], "src/components/ui/button.tsx", 70, { file: "src/feature/events/SideCard.tsx", line: 93 });
    expect(codePart(c)).toBe("SideCard src/feature/events/SideCard.tsx:93 › Button button.tsx:70");
  });

  it("with no file that uses it, the nearest app component by name, then the primitive", () => {
    const c = react(["Badge", "EventRow"], "node_modules/some-ui/badge.js", 12);
    expect(codePart(c)).toBe("in EventRow › Badge badge.js:12");
  });

  it("the app's own component keeps its file first, with where it is used", () => {
    const c = react(["EventRow", "EventList"], "src/feature/EventRow.tsx", 40, { file: "src/feature/EventList.tsx", line: 18 });
    expect(codePart(c)).toBe("EventRow src/feature/EventRow.tsx:40, used in EventList.tsx:18");
  });

  it("names and paths that are primitives", () => {
    expect(isPrimitive("Button")).toBe(true);
    expect(isPrimitive("ToneBadge")).toBe(false);
    expect(isPrimitive("Whatever", "src/components/ui/x.tsx")).toBe(true);
    expect(isPrimitive("SideCard", "src/feature/SideCard.tsx")).toBe(false);
    // A feature's own ui folder is the app's, not a library's.
    expect(isPrimitive("IconLine", "src/feature/dance/list/ui/EventCard.tsx")).toBe(false);
    expect(isPrimitive("Whatever", "packages/ui/src/x.tsx")).toBe(true);
  });
});

describe("a production site with no dev build", () => {
  const none: ComponentInfo = { framework: "none", chain: [], where: { kind: "silent" } };

  it("a test id, the role and name, the part it sits in and the selector; no file", () => {
    const line = findLine(none, el({ testId: 'data-testid="join"', role: "button", name: "Join", text: "Join", container: '"Upcoming events"' }));
    expect(line).toBe('   find: data-testid="join" · button "Join" · in "Upcoming events" · css div.card > button');
    expect(line).not.toMatch(/\.tsx|\.js:/);
  });

  it("words the element shows beside a different accessible name are quoted to search for", () => {
    expect(findLine(none, el({ role: "button", name: "Close dialog", text: "×" }))).toBe('   find: button "Close dialog" · words "×" · css div.card > button');
  });

  it("with a file known, the selector is left to the full form", () => {
    const c = react(["SideCard"], "src/SideCard.tsx", 9);
    expect(findLine(c, el({ role: "button", name: "Join" }))).toBe('   find: SideCard src/SideCard.tsx:9 · button "Join"');
    expect(findLine(c, el({ role: "button", name: "Join" }), true)).toBe('   find: SideCard src/SideCard.tsx:9 · button "Join" · css div.card > button');
  });
});

describe("what the page offers, read from the DOM", () => {
  it("a test id on it or just above it, its role, its accessible name, the heading of its part", () => {
    document.body.innerHTML = `<section><h2>Upcoming events</h2><ul data-testid="events"><li><button aria-label="Join West Coast Swing">Join</button></li></ul></section>
      <dialog open aria-label="Edit event"><input id="title"></dialog><a>no href</a>`;
    const button = document.querySelector("button") as Element;
    expect(testIdOf(button)).toBe('data-testid="events" (around it)');
    expect(roleOf(button)).toBe("button");
    expect(nameOf(button)).toBe("Join West Coast Swing");
    expect(containerOf(button)).toBe('"Upcoming events"');
    const input = document.querySelector("input") as Element;
    expect(roleOf(input)).toBe("textbox");
    expect(containerOf(input)).toBe('dialog "Edit event"');
    expect(roleOf(document.querySelector("a") as Element)).toBeUndefined();
  });

  it("a field wrapped in its label, with no id, is named by that label", () => {
    document.body.innerHTML = `<label>Email address <input type="email"></label><label for="pw">Password</label><input id="pw">`;
    const [wrapped, byFor] = document.querySelectorAll("input");
    expect(nameOf(wrapped as Element)).toBe("Email address");
    expect(nameOf(byFor as Element)).toBe("Password");
  });

  it("the part a card's own title sits in is the list's heading, never the next card's title", () => {
    document.body.innerHTML = `<section><h2>This week</h2><div class="grid">
      <article><div class="body"><h3>Night Market</h3><p>Fri</p></div></article>
      <article><header><h3>Synth & Strings</h3></header><footer><button>Get tickets</button></footer></article>
      <article><div class="art"></div><div class="foot"><button>Get tickets</button></div></article>
    </div></section>`;
    const [title] = document.querySelectorAll("h3");
    const [, second, third] = document.querySelectorAll("article");
    expect(containerOf(title as Element)).toBe('"This week"');
    expect(containerOf(second?.querySelector("button") as Element)).toBe('"Synth & Strings"');
    expect(containerOf(third?.querySelector("button") as Element)).toBe('"This week"');
  });

  it("an id a build made up is not offered", () => {
    expect(stableId("join-form")).toBe(true);
    for (const id of [":r1:", "radix-:R2:", "headlessui-menu-3", "a1b2c3d4e5f6a7b8", "row-12345"]) expect(stableId(id)).toBe(false);
  });
});
