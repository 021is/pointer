// @vitest-environment happy-dom
// S130: a page opened from the computer is its own source. There is no dev server to ask and no
// framework to read, and none is needed — the page's URL is the path an agent opens. Pointer names
// that path and never reads the file.
import { afterEach, describe, expect, it } from "vitest";
import { codePart, findLine } from "../src/bundle/find";
import type { ComponentInfo, ElementInfo } from "../src/bundle/types";
import { describeComponent } from "../src/source/frameworks";
import { localFileSource } from "../src/source/local";

const HTTP = "http://localhost:3300/dance";

afterEach(() => {
  window.happyDOM.setURL(HTTP);
  document.body.replaceChildren();
});

describe("the page's own file", () => {
  it("is the path, whole, with the file:// prefix dropped", () => {
    expect(localFileSource("file:///home/me/drawings/logo.svg")).toEqual({ file: "/home/me/drawings/logo.svg" });
  });

  it("reads %20 and its like back as the characters they stand for", () => {
    expect(localFileSource("file:///home/me/My%20Drawings/a%2Bb.svg")).toEqual({ file: "/home/me/My Drawings/a+b.svg" });
  });

  it("keeps a literal % in a file name, and still reads the escapes around it", () => {
    // A `%` is a legal character in a file name, and Chrome leaves it as it stands in the URL: a
    // whole-path decode throws on it, and every element on the page would then answer "lookup
    // failed" over one character in the name.
    expect(localFileSource("file:///home/me/100%.svg")).toEqual({ file: "/home/me/100%.svg" });
    expect(localFileSource("file:///home/me/My%20Drawings/100%.svg")).toEqual({ file: "/home/me/My Drawings/100%.svg" });
    expect(localFileSource("file:///home/me/caf%C3%A9/50%25%20off%.txt")).toEqual({ file: "/home/me/café/50% off%.txt" });
  });

  it("keeps the whole path, never cut to its last parts as a repo path is", () => {
    const deep = "file:///home/me/work/projects/site/build/static/pages/about.html";
    expect(localFileSource(deep)).toEqual({ file: "/home/me/work/projects/site/build/static/pages/about.html" });
  });

  it("leaves a query and a fragment out of the path", () => {
    expect(localFileSource("file:///home/me/a.svg?v=2#top")).toEqual({ file: "/home/me/a.svg" });
  });

  it("is nothing at all on any other page", () => {
    expect(localFileSource("http://localhost:3300/dance")).toBeNull();
    expect(localFileSource("https://danceclub.app/")).toBeNull();
    expect(localFileSource("chrome://extensions/")).toBeNull();
    expect(localFileSource("not a url at all")).toBeNull();
  });
});

describe("what the probe answers on a page opened from the computer", () => {
  it("names the file, with no framework claimed and no component invented", async () => {
    window.happyDOM.setURL("file:///home/me/drawings/logo.svg");
    const circle = document.createElement("circle");
    document.body.append(circle);
    const info = await describeComponent(circle);
    expect(info).toEqual({
      framework: "none",
      chain: [],
      where: { kind: "found", source: { file: "/home/me/drawings/logo.svg" } },
    });
  });

  it("names it for a local build too, where the bundle's own dev info is gone", async () => {
    window.happyDOM.setURL("file:///home/me/site/dist/index.html");
    const el = document.createElement("div");
    // A built bundle leaves a fiber with nothing in it: the file the page came from is the answer.
    Object.assign(el, { __reactFiber$x1: { type: "div" } });
    document.body.append(el);
    const info = await describeComponent(el);
    expect(info.where).toEqual({ kind: "found", source: { file: "/home/me/site/dist/index.html" } });
  });

  it("never overrides a file the build itself named", async () => {
    window.happyDOM.setURL("file:///home/me/site/dist/index.html");
    const el = document.createElement("div");
    Object.assign(el, { __reactFiber$x1: { type: "div", _debugSource: { fileName: "/app/src/Card.tsx", lineNumber: 7 } } });
    document.body.append(el);
    const info = await describeComponent(el);
    expect(info.where).toEqual({ kind: "found", source: { file: "src/Card.tsx", line: 7 } });
  });
});

const el = (): ElementInfo => ({ selector: "svg > circle", tag: "circle", size: { w: 40, h: 40 }, id: "dot" });
const localFile: ComponentInfo = {
  framework: "none",
  chain: [],
  where: { kind: "found", source: { file: "/home/me/drawings/logo.svg" } },
};

describe("how a local file reads in the paste", () => {
  it("is the plain path, with nothing said about a component that does not exist", () => {
    expect(codePart(localFile)).toBe("/home/me/drawings/logo.svg");
    expect(findLine(localFile, el())).toContain("/home/me/drawings/logo.svg");
  });

  it("carries no line number: a file has no line of its own", () => {
    expect(codePart(localFile)).not.toMatch(/:\d/);
  });
});
