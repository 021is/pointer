// Shorter (S71 items 7, 8 and acceptance 6): the task is one line that asks for the check at the
// same size and theme; how to read a copy is the guide, printed while it is on; the picture's
// token line is gone; three marks take at least 30% fewer words than 1.3.0's for the same marks.
import { describe, expect, it } from "vitest";
import { formatBeside, formatBundle, formatStrip } from "../src/bundle/format";
import type { Bundle, ComponentInfo, PinInfo } from "../src/bundle/types";
import { GUIDE_TEXT } from "../src/shared/guide";

const found = (chain: string[], file: string, line: number, usedAt?: { file: string; line: number }): ComponentInfo => ({
  framework: "react",
  chain,
  where: { kind: "found", source: { file, line }, usedAt },
});

/** The same three marks as the 1.3.0 measure (a pick with a change, a comment on a shared Button, an idea). */
const pins: PinInfo[] = [
  {
    n: 1,
    kind: "pick",
    component: found(["IconLine", "EventCard"], "src/feature/dance/list/ui/EventCard.tsx", 190, { file: "src/feature/dance/list/ui/EventRows.tsx", line: 32 }),
    el: { selector: "span.truncate", tag: "span", text: "Nov 13 – 22", size: { w: 74, h: 20 }, style: "font 14px", container: '"Upcoming events"', which: '2nd of 3 in "Upcoming events"' },
    changes: ["gap 6px → 8px"],
    note: "make it lighter",
  },
  {
    n: 2,
    kind: "comment",
    component: found(["Button", "SideCard"], "src/components/ui/button.tsx", 70, { file: "src/feature/events/SideCard.tsx", line: 93 }),
    el: { selector: "aside button.btn", tag: "button", text: "Join event", size: { w: 96, h: 40 }, role: "button", name: "Join event", container: '"Your plan"' },
    changes: [],
    note: "full width on mobile",
  },
  {
    n: 3,
    kind: "idea",
    component: found(["EventCard", "EventRows"], "src/feature/dance/list/ui/EventCard.tsx", 27),
    el: { selector: "article.card", tag: "article", text: "Salsa night Fri 20:00", size: { w: 320, h: 180 }, role: "article", container: '"Upcoming events"' },
    changes: [],
    note: "too busy?",
  },
];

const bundle = (guide: boolean): Bundle => ({
  url: "https://app.example.com/dance",
  viewport: { w: 1440, h: 788 },
  page: ["light theme"],
  guide,
  crops: [],
  pins,
  shapeNotes: [],
  drawings: { arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: [], pasted: 0 },
  image: { w: 720, h: 300 },
});

/** A word has a letter or a digit: the "·" and "›" between parts are not words. */
const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** 1.3.0's words for these three marks, counted from origin/main's format.ts (TF573, 2026-12-11):
 *  the strip printed on the picture, and the full text. */
const OLD_STRIP = 134;
const OLD_FULL = 160;

describe("the task, one line", () => {
  it("asks for the check at the same size and theme, an idea's ask kept short", () => {
    const [, task] = formatStrip(bundle(false), true).split("\n");
    expect(task).toBe("Task: do each [n], check it at this size and theme, answer per [n]. Idea?: critique as a UI/UX expert, 2–3 fixes, build nothing until the user picks.");
  });

  it("the guide follows the task while it is on, once per copy; off, it is gone", () => {
    expect(formatStrip(bundle(true), true).split("\n")[2]).toBe(GUIDE_TEXT);
    expect(GUIDE_TEXT).toContain("one or two words: say how you read them");
    expect(GUIDE_TEXT).toContain("everywhere or only here?");
    expect(formatStrip(bundle(false), true)).not.toContain("How to read");
    expect(formatBeside(bundle(true))).not.toContain("How to read");
  });

  it("no image token line", () => {
    expect(formatBundle(bundle(true))).not.toMatch(/^image:/m);
  });
});

describe("three marks, at least 30% fewer words than 1.3.0's", () => {
  it("on the picture's strip and in the full text, once a chat has the guide", () => {
    expect(words(formatStrip(bundle(false), true))).toBeLessThanOrEqual(Math.floor(OLD_STRIP * 0.7));
    expect(words(formatBundle(bundle(false)))).toBeLessThanOrEqual(Math.floor(OLD_FULL * 0.7));
  });
});
