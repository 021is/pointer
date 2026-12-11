// The person's choices are kept for them (Edvard, 2026-12-11; 13:14Z "every time I refresh the
// page"): Copy's output, the last tool and the bar's way, one of each for every site and tab, in
// chrome.storage.local, read when the bar starts; a new install starts on Picture with text on it,
// Comment, and the bar across.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let stored: Record<string, unknown>;
let writes: Record<string, unknown>[];

/** The module as a new page loads it: nothing read yet. */
async function fresh() {
  vi.resetModules();
  return import("../src/keep/choices");
}

beforeEach(() => {
  stored = {};
  writes = [];
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: async (key: string) => (key in stored ? { [key]: stored[key] } : {}),
        set: async (items: Record<string, unknown>) => {
          writes.push(items);
          Object.assign(stored, items);
        },
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a kept choice", () => {
  it("a new install starts on Picture with text on it, Comment and the bar across, and writes nothing until a choice changes", async () => {
    const { outputChoice, toolChoice, dirChoice } = await fresh();
    expect([await outputChoice.load(), await toolChoice.load(), await dirChoice.load()]).toEqual(["printed", "comment", "row"]);
    outputChoice.keep("printed");
    toolChoice.keep("comment");
    dirChoice.keep("row");
    expect(writes).toEqual([]);
  });

  it("each choice is kept, and the next page, tab or reload starts on it", async () => {
    const first = await fresh();
    await Promise.all([first.outputChoice.load(), first.toolChoice.load(), first.dirChoice.load()]);
    first.outputChoice.keep("text");
    first.toolChoice.keep("pick");
    first.dirChoice.keep("column");
    first.dirChoice.keep("column");
    expect(writes).toHaveLength(3);
    const next = await fresh();
    expect([await next.outputChoice.load(), await next.toolChoice.load(), await next.dirChoice.load()]).toEqual(["text", "pick", "column"]);
  });

  it("nothing is written before the kept choice is read: the first paint never overwrites it", async () => {
    stored = { "copy:output": "text", "choice:tool": "pen", "choice:dir": "column" };
    const { outputChoice, toolChoice, dirChoice } = await fresh();
    outputChoice.keep("printed");
    toolChoice.keep("comment");
    dirChoice.keep("row");
    expect(writes).toEqual([]);
    expect([await outputChoice.load(), await toolChoice.load(), await dirChoice.load()]).toEqual(["text", "pen", "column"]);
  });

  it("a kept value this version can't read, or storage that fails, starts on the default and says so", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stored = { "copy:output": "hologram", "choice:tool": "lasso", "choice:dir": "sideways" };
    const odd = await fresh();
    expect([await odd.outputChoice.load(), await odd.toolChoice.load(), await odd.dirChoice.load()]).toEqual(["printed", "comment", "row"]);
    vi.stubGlobal("chrome", { storage: { local: { get: async () => Promise.reject(new Error("no storage")) } } });
    expect(await (await fresh()).toolChoice.load()).toBe("comment");
    expect(warn).toHaveBeenCalledTimes(4);
  });

  it("storage gone under the page (the extension reloaded) says so and never throws", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { toolChoice } = await fresh();
    await toolChoice.load();
    vi.stubGlobal("chrome", {});
    expect(() => toolChoice.keep("pick")).not.toThrow();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith("Pointer: the tool was not kept:", expect.any(TypeError)));
  });
});

describe("at the bar's start", () => {
  it("every kept choice is used", async () => {
    stored = { "copy:output": "text", "choice:tool": "pick", "choice:dir": "column", "copy:guide": "off" };
    const { restoreChoices } = await fresh();
    const used: string[] = [];
    await restoreChoices(() => ({ output: "printed", tool: "comment", dir: "row", guide: true }), {
      output: (o) => used.push(o),
      tool: (t) => used.push(t),
      dir: (d) => used.push(d),
      guide: (on) => used.push(`guide ${on}`),
    });
    expect(used.sort()).toEqual(["column", "guide false", "pick", "text"]);
  });

  it("the reading guide is on for a new install, and its switch is kept", async () => {
    stored = {};
    const { guideChoice, keepChoices } = await fresh();
    expect(await guideChoice.load()).toBe("on");
    keepChoices({ output: "printed", tool: "comment", guide: false });
    await vi.waitFor(() => expect(stored["copy:guide"]).toBe("off"));
  });

  it("a choice made while they are read wins and is kept", async () => {
    stored = { "copy:output": "text", "choice:tool": "pick", "choice:dir": "column" };
    const { restoreChoices } = await fresh();
    const now = { output: "printed" as const, tool: "comment" as "comment" | "box", dir: "row" as const, guide: true };
    const used: string[] = [];
    const slow = restoreChoices(() => now, { output: (o) => used.push(o), tool: (t) => used.push(t), dir: (d) => used.push(d), guide: () => {} });
    now.tool = "box";
    await slow;
    expect(used.sort()).toEqual(["column", "text"]);
    expect(stored["choice:tool"]).toBe("box");
  });
});
