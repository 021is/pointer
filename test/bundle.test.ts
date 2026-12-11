import { describe, expect, it } from "vitest";
import { clip, formatBundle, formatDrawings } from "../src/bundle/format";
import { firstFamily, keyStyles, toHex } from "../src/bundle/key-styles";
import type { Bundle, PinInfo } from "../src/bundle/types";

const pick: PinInfo = {
  n: 1,
  kind: "pick",
  component: {
    framework: "react",
    chain: ["ProfileCard", "EventList", "EventsPage"],
    where: { kind: "found", source: { file: "src/feature/profile/ProfileCard.tsx", line: 24 } },
  },
  el: {
    selector: "div.card",
    tag: "div",
    text: "Anna  Müller\n · 3 events",
    className: "flex p-4 rounded-xl",
    size: { w: 320, h: 180 },
    style: "font 15px/21px Inter 600 · color #1a1a2e",
  },
  changes: ["font-size 15px → 17px", "color #1a1a2e → #5b3df5"],
  note: "more air above the name ",
};

const comment: PinInfo = {
  n: 2,
  kind: "comment",
  component: {
    framework: "react",
    chain: ["JoinButton"],
    where: { kind: "unknown", why: "no source map for page.js" },
  },
  el: { selector: "button.btn", tag: "button", text: "Join event", className: "btn w-auto", size: { w: 96, h: 40 } },
  changes: [],
  note: "full width on mobile",
};

const bundle: Bundle = {
  url: "https://app.example.com/events/42",
  viewport: { w: 1280, h: 800 },
  crops: [],
  pins: [pick, comment],
  shapeNotes: [],
  drawings: { arrows: 1, boxes: 2, ellipses: 0, pens: 0, texts: ["bigger"], pasted: 0 },
  image: { w: 640, h: 380 },
};

describe("formatBundle", () => {
  it("writes the few lines the agent needs, in order", () => {
    expect(formatBundle(bundle)).toBe(
      [
        "Pointer · https://app.example.com/events/42 · viewport 1280×800 · react",
        'Task: each [n] (its number is on the picture) is the user\'s words, then "find:", the ways to its code, surest first (a file:line; A › B: the app\'s A renders B; quoted words: search the code, then translation files). Do what the words say, turn "changed" (live CSS edits) into code, answer per [n] what you did.',
        "image: 640×380 (≈325 tokens), numbers on it match [n] below",
        'drawn: 1 arrow, 2 boxes, text "bigger"',
        '[1] pick: "more air above the name"',
        '   find: ProfileCard src/feature/profile/ProfileCard.tsx:24 · words "Anna Müller · 3 events" · css div.card',
        "   size: 320×180",
        "   style: font 15px/21px Inter 600 · color #1a1a2e",
        "   changed: font-size 15px → 17px",
        "            color #1a1a2e → #5b3df5",
        '[2] comment: "full width on mobile"',
        '   find: component JoinButton · words "Join event" · css button.btn',
        "   file: unknown (no source map for page.js)",
        "   size: 96×40",
        '   class: "btn w-auto"',
      ].join("\n"),
    );
  });

  it("is text only, with no image or drawing lines, for a plain pick", () => {
    const text = formatBundle({ ...bundle, pins: [pick], image: null, drawings: { arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: [], pasted: 0 } });
    expect(text).not.toContain("image:");
    expect(text).not.toContain("drawn:");
    // Pointer, Task, the head with the user's words, find, size, style, two changes.
    expect(text.split("\n")).toHaveLength(8);
    expect(text.split("\n")[1]).not.toContain("picture");
  });

  it("with no files from the page, each mark is found by what it shows, the task says where words live", () => {
    const plain: PinInfo = { ...comment, component: { framework: "none", chain: [], where: { kind: "silent" } } };
    const lines = formatBundle({ ...bundle, pins: [plain], image: null }).split("\n");
    expect(lines[1]).toContain("quoted words: search the code, then translation files");
    expect(lines[3]).toBe('[2] comment: "full width on mobile"');
    expect(lines[4]).toBe('   find: words "Join event" · css button.btn');
  });

  it("has no Task line when nothing is marked (a plain screenshot)", () => {
    expect(formatBundle({ ...bundle, pins: [] }).split("\n")[1]).toMatch(/^image:/);
  });

  it("names no framework when the page has none and falls back to the tag", () => {
    const plain: PinInfo = { ...comment, component: { framework: "none", chain: [], where: { kind: "silent" } } };
    const text = formatBundle({ ...bundle, pins: [plain], image: null });
    expect(text.split("\n")[0]).toBe("Pointer · https://app.example.com/events/42 · viewport 1280×800");
    expect(text).toContain('[2] comment: "full width on mobile"');
    expect(text.split("\n").slice(2).join("\n")).not.toContain("file:");
  });

  it("a shared component: the app's file that uses it first, the shared one after", () => {
    const button: PinInfo = {
      ...comment,
      component: {
        framework: "react",
        chain: ["Button", "FullScreenMenu"],
        where: {
          kind: "found",
          source: { file: "src/components/ui/button.tsx", line: 52 },
          usedAt: { file: "src/feature/site/menu/FullScreenMenu.tsx", line: 40 },
        },
      },
    };
    const lines = formatBundle({ ...bundle, pins: [button], image: null }).split("\n");
    expect(lines[4]).toBe('   find: FullScreenMenu src/feature/site/menu/FullScreenMenu.tsx:40 › Button button.tsx:52 · words "Join event" · css button.btn');
  });

  it("clips long text with an ellipsis", () => {
    expect(clip("a".repeat(100), 10)).toBe(`${"a".repeat(9)}…`);
    expect(formatDrawings({ arrows: 0, boxes: 1, ellipses: 2, pens: 1, texts: [], pasted: 0 })).toBe(
      "drawn: 1 box, 2 ellipses, 1 pen stroke",
    );
    expect(formatDrawings({ arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: [], pasted: 2 })).toBe(
      "drawn: 2 pasted images (a reference laid on the page, not the page)",
    );
  });
});

describe("keyStyles", () => {
  it("writes the look in one line and leaves defaults out", () => {
    expect(
      keyStyles({
        display: "flex",
        "font-size": "15px",
        "line-height": "21px",
        "font-family": '"Inter", system-ui, sans-serif',
        "font-weight": "600",
        color: "rgb(26, 26, 46)",
        "background-color": "rgba(0, 0, 0, 0)",
        padding: "16px 24px",
        margin: "0px",
        gap: "normal",
        "border-radius": "12px",
        border: "0px none rgb(26, 26, 46)",
      }),
    ).toBe("flex · font 15px/21px Inter 600 · color #1a1a2e · padding 16px 24px · radius 12px");
  });

  it("keeps a red background (its hex ends in 00 but it is not transparent)", () => {
    expect(keyStyles({ "background-color": "rgb(255, 0, 0)" })).toBe("bg #ff0000");
  });

  it("converts colours and families", () => {
    expect(toHex("rgba(91, 61, 245, 0.5)")).toBe("#5b3df580");
    expect(toHex("color-mix(in srgb, red, blue)")).toBe("color-mix(in srgb, red, blue)");
    expect(firstFamily("'Geist Sans', Arial")).toBe("Geist Sans");
  });
});
