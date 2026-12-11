// The page's state and the element's (S71 item 5): the agent checks its change in the same theme,
// with the same dialog or menu open, on the element in the same state the user saw.
// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { findLine } from "../src/bundle/find";
import { formatBundle } from "../src/bundle/format";
import type { Bundle } from "../src/bundle/types";
import { elementState, pageState } from "../src/pick/page-state";

describe("the page's state", () => {
  it("a dark page with a dialog open says both", () => {
    document.documentElement.removeAttribute("style");
    document.body.setAttribute("style", "background-color: rgb(17, 17, 20)");
    document.body.innerHTML = `<main><h1>Events</h1></main>
      <div role="dialog" aria-labelledby="t"><h2 id="t">Edit event</h2><input></div>`;
    expect(pageState()).toEqual(["dark theme", 'dialog "Edit event" open']);
  });

  it("a light page, a menu open from its button, a closed dialog not named", () => {
    document.body.setAttribute("style", "background-color: #ffffff");
    document.body.innerHTML = `<button aria-expanded="true" aria-haspopup="menu">Account</button>
      <ul role="menu"><li role="menuitem">Sign out</li></ul>
      <dialog><h2>Hidden one</h2></dialog>
      <div role="dialog" aria-label="Gone" style="display: none"></div>`;
    expect(pageState()).toEqual(["light theme", 'menu "Account" open']);
  });

  it("the first line carries it", () => {
    const b: Bundle = {
      url: "http://localhost:3000/",
      viewport: { w: 390, h: 844 },
      crops: [],
      pins: [],
      shapeNotes: [],
      drawings: { arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: [], pasted: 0 },
      image: null,
      page: ["dark theme", 'dialog "Edit event" open'],
    };
    expect(formatBundle(b).split("\n")[0]).toBe('Pointer · http://localhost:3000/ · viewport 390×844 · dark theme · dialog "Edit event" open');
  });
});

describe("the element's state", () => {
  it("disabled, selected, checked, current, open, invalid", () => {
    document.body.innerHTML = `<button disabled>Join</button><div role="tab" aria-selected="true">Week</div>
      <input type="checkbox" checked><a href="/" aria-current="page">Home</a>
      <button aria-expanded="true">More</button><input aria-invalid="true"><button>Plain</button>`;
    const [join, more, plain] = document.querySelectorAll("button");
    expect(elementState(join as Element)).toBe("disabled");
    expect(elementState(document.querySelector("[role=tab]") as Element)).toBe("selected");
    expect(elementState(document.querySelector("input[type=checkbox]") as Element)).toBe("checked");
    expect(elementState(document.querySelector("a") as Element)).toBe("current");
    expect(elementState(more as Element)).toBe("open");
    expect(elementState(document.querySelector("input[aria-invalid]") as Element)).toBe("invalid");
    expect(elementState(plain as Element)).toBeUndefined();
  });

  it("the find line puts it beside the role and name", () => {
    const line = findLine({ framework: "none", chain: [], where: { kind: "silent" } }, { selector: "button", tag: "button", size: { w: 1, h: 1 }, role: "button", name: "Join", state: "disabled" });
    expect(line).toBe('   find: button "Join" (disabled) · css button');
  });
});
