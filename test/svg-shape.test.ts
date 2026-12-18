// @vitest-environment happy-dom
// S130 scope 4: inside an SVG, name the shape the way Pointer names any element — its tag, its id
// or the name it was given, its size — so "the circle at the top left" reaches an agent as
// something it can find in the file. Two SVG facts the HTML path got wrong: a tag in an SVG keeps
// its own case (linearGradient is not lineargradient, and a selector lowering it finds nothing),
// and an SVG's name is a <title> CHILD, not a title attribute.
import { describe, expect, it } from "vitest";
import { describeElement, shortName, viewRect } from "../src/pick/describe";
import { labelOf, nameOf } from "../src/pick/hooks";

const SVG = "http://www.w3.org/2000/svg";

/** A drawing as a person's file has it, built in the SVG namespace as a browser would. */
function drawing(): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 300 200");
  const shape = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
    return el;
  };
  shape("circle", { id: "dot", cx: "60", cy: "50", r: "24" });
  shape("circle", { cx: "140", cy: "50", r: "24", "aria-label": "the blue dot" });
  shape("linearGradient", { id: "fade" });
  const named = shape("rect", { x: "0", y: "0", width: "300", height: "200" });
  const title = document.createElementNS(SVG, "title");
  title.textContent = "the backdrop";
  named.append(title);
  document.body.append(svg);
  return svg as SVGSVGElement;
}

describe("a shape in an SVG", () => {
  it("is named by its own tag, with its case kept", () => {
    const svg = drawing();
    try {
      const gradient = svg.querySelector("#fade");
      if (!gradient) throw new Error("the fixture has no gradient");
      expect(describeElement(gradient).tag).toBe("linearGradient");
      expect(describeElement(gradient).tag).not.toBe("lineargradient");
    } finally {
      svg.remove();
    }
  });

  it("is named by its tag and its id in the hover label, with its size", () => {
    const svg = drawing();
    try {
      const dot = svg.querySelector("#dot");
      if (!dot) throw new Error("the fixture has no dot");
      expect(shortName(dot, { ...viewRect(dot), w: 48, h: 48 })).toBe("circle#dot 48×48");
    } finally {
      svg.remove();
    }
  });

  it("takes the name it was given, aria-label first", () => {
    const svg = drawing();
    try {
      const blue = svg.querySelectorAll("circle")[1];
      if (!blue) throw new Error("the fixture has no second circle");
      expect(nameOf(blue)).toBe("the blue dot");
    } finally {
      svg.remove();
    }
  });

  it("takes an SVG's <title> child as the name, which no title attribute carries", () => {
    const svg = drawing();
    try {
      const rect = svg.querySelector("rect");
      if (!rect) throw new Error("the fixture has no rect");
      expect(rect.getAttribute("title")).toBeNull();
      expect(labelOf(rect)).toBe("the backdrop");
    } finally {
      svg.remove();
    }
  });

  it("finds the shape again by the selector it names", () => {
    const svg = drawing();
    try {
      const dot = svg.querySelector("#dot");
      if (!dot) throw new Error("the fixture has no dot");
      const { selector } = describeElement(dot);
      expect(document.querySelector(selector)).toBe(dot);
    } finally {
      svg.remove();
    }
  });
});
