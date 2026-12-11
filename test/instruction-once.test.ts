// The line that tells the agent how to read the marks is said once per copy: never per crop or per
// pin, in the full form and the compact one alike, and not again beside a picture that prints it.
import { describe, expect, it } from "vitest";
import { IDEA_ASK, formatBeside, formatBundle, formatStrip } from "../src/bundle/format";
import type { Bundle, ComponentInfo, PinInfo } from "../src/bundle/types";

const comp: ComponentInfo = { framework: "react", chain: ["StepRow"], where: { kind: "unknown", why: "no source map" } };
const pin = (n: number, kind: "idea" | "comment" | "pick"): PinInfo => ({
  n,
  kind,
  component: comp,
  el: { selector: `li:nth-of-type(${n}) span`, tag: "span", size: { w: 120, h: 20 } },
  changes: [],
  note: `thought ${n}`,
});
const bundle: Bundle = {
  url: "http://localhost:3300/dance",
  viewport: { w: 1440, h: 788 },
  crops: ["A", "B", "C"].map((label) => ({ label, component: comp, size: { w: 200, h: 80 }, shown: "whole" as const })),
  pins: [pin(1, "idea"), pin(2, "idea"), pin(3, "comment")],
  shapeNotes: [],
  drawings: { arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: [], pasted: 0 },
  image: { w: 200, h: 290 },
};

const count = (text: string, part: string) => text.split(part).length - 1;

describe("the instruction, once per copy", () => {
  it.each([
    ["the full text", formatBundle(bundle)],
    ["the compact text", formatStrip(bundle, true)],
  ])("%s with 3 crops and 3 pins says the task once and an idea's ask once", (_, text) => {
    expect(count(text, "Task:")).toBe(1);
    expect(count(text, IDEA_ASK)).toBe(1);
    expect(count(text, "build nothing")).toBe(1);
  });

  it("with the reading guide on, an idea's ask is still said once", () => {
    for (const text of [formatBundle({ ...bundle, guide: true }), formatStrip({ ...bundle, guide: true }, true)]) {
      expect(count(text, "How to read")).toBe(1);
      expect(count(text, "critique")).toBe(1);
      expect(count(text, "UI/UX expert")).toBe(1);
    }
  });

  it("beside a picture that prints the task, the text leaves it out", () => {
    const beside = formatBeside(bundle);
    expect(count(beside, "Task:")).toBe(0);
    expect(count(beside, "UI/UX expert")).toBe(0);
    expect(beside).toMatch(/^Pointer · /);
    expect(beside).toContain('[1] idea? "thought 1"\n   find: component StepRow');
  });
});
