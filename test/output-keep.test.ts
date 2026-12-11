// Copy's choice is kept for the person (Edvard, 2026-12-11): one choice for every site and tab, in
// chrome.storage.local, read when the bar starts; a new install starts on Picture with text on it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let stored: Record<string, unknown>;
let writes: Record<string, unknown>[];

async function fresh() {
  vi.resetModules();
  return import("../src/keep/output-keep");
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

describe("Copy's kept choice", () => {
  it("a new install starts on Picture with text on it, and writes nothing until a choice changes", async () => {
    const { keepOutput, loadOutput } = await fresh();
    expect(await loadOutput()).toBe("printed");
    keepOutput("printed");
    expect(writes).toEqual([]);
  });

  it("a choice is kept, and the next page or tab starts on it", async () => {
    const first = await fresh();
    await first.loadOutput();
    first.keepOutput("picture");
    first.keepOutput("picture");
    expect(writes).toHaveLength(1);
    const next = await fresh();
    expect(await next.loadOutput()).toBe("picture");
  });

  it("nothing is written before the kept choice is read: the first paint never overwrites it", async () => {
    stored = { "copy:output": "text" };
    const { keepOutput, loadOutput } = await fresh();
    keepOutput("printed");
    expect(writes).toEqual([]);
    expect(await loadOutput()).toBe("text");
  });

  it("a kept value this version can't read, or storage that fails, starts on the default and says so", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stored = { "copy:output": "hologram" };
    expect(await (await fresh()).loadOutput()).toBe("printed");
    vi.stubGlobal("chrome", { storage: { local: { get: async () => Promise.reject(new Error("no storage")) } } });
    expect(await (await fresh()).loadOutput()).toBe("printed");
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
