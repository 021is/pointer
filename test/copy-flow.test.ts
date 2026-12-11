// @vitest-environment happy-dom
// Copy's flow on its real outputs: what buildBundle gives per output, clear after copy with
// Undo, the preview's payload and its failure, and a crop larger than the screen said plainly.
// The screenshot and the probe are stubbed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Output } from "../src/shared/output";

vi.mock("../src/capture/picture", () => ({
  screenshot: vi.fn(async () => ({ naturalWidth: 100, naturalHeight: 100 })),
  picture: vi.fn(async (_cuts: unknown, strip: string | null) => ({
    blob: new Blob([strip ?? "no strip"], { type: "image/png" }),
    size: { w: 10, h: 10 },
  })),
}));
vi.mock("../src/source/client", () => ({
  componentOf: vi.fn(async () => ({ framework: "none", chain: [], where: { kind: "silent" } })),
}));

const { buildBundle, copyBundle, estimateCosts } = await import("../src/capture/copy");
const { pictureSize, textTokens } = await import("../src/capture/estimate");
const { imageTokens } = await import("../src/shared/geometry");
const { picture } = await import("../src/capture/picture");
const { copyFlow } = await import("../src/ui/copy-flow");
const { createHistory } = await import("../src/ui/history");
const { initialState } = await import("../src/ui/state");

function setup(output: Output) {
  document.body.innerHTML = `<button id="b" style="width:80px;height:30px">Join</button>`;
  const el = document.getElementById("b") as Element;
  const state = { ...initialState(), output };
  state.marks = [{ kind: "comment", color: "red", el, at: { x: 10, y: 10 }, anchor: null, note: "bigger" }];
  return { state, host: document.createElement("div"), changesOf: () => [] };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("buildBundle per output", () => {
  it("Text only: the compact text, no picture", async () => {
    const { text, image } = buildBundle(setup("text"));
    expect(image).toBeNull();
    const body = (await text) ?? "";
    expect(body).toMatch(/^Pointer · /);
    expect(body).toContain('[1] comment: "bigger"\n   find: id "b" · button "Join" · css #b');
  });

  // The DanceClub plane's 14:41Z paste: marks [1] [2] on the picture and no words anywhere; the
  // picture now says where its words are, or that they are not in it (S71 item 9).
  it("Picture only: no text, and the picture says its words are not in it", async () => {
    const { text, image } = buildBundle(setup("image"));
    expect(text).toBeNull();
    await image;
    expect(vi.mocked(picture).mock.calls[0]?.[1]).toBe(
      'Pointer: picture only, the words of [1] are not in it. Ask the user what they say, or to copy as "Picture with text on it".',
    );
  });

  it("Picture + text: the picture says its words come beside it, and the full text with the task", async () => {
    const { text, image } = buildBundle(setup("picture"));
    await image;
    expect(vi.mocked(picture).mock.calls[0]?.[1]).toBe(
      'Pointer: the words of [1] come as text with this picture. None? Ask the user to copy again as "Picture with text on it".',
    );
    expect(await text).toContain('[1] comment: "bigger"');
    expect(await text).not.toMatch(/^image:/m);
    expect(await text).toContain("Task:");
  });

  it("Picture with text on it, the default: the strip printed under the picture, the text beside it without the task again", async () => {
    expect(initialState().output).toBe("printed");
    const { text, image } = buildBundle(setup("printed"));
    await image;
    expect(vi.mocked(picture).mock.calls[0]?.[1]).toContain("Task:");
    expect(vi.mocked(picture).mock.calls[0]?.[1]).toContain("[1] comment");
    expect(await text).toContain('[1] comment: "bigger"');
    expect(await text).not.toContain("Task:");
  });
});

describe("Copy's menu prices what the copy gives", () => {
  it.each(["picture", "printed", "text", "image"] as const)("%s: the menu's cost is the copied picture and text", async (output) => {
    // The picture's real size: its cuts packed, as picture() packs them.
    if (output !== "text")
      vi.mocked(picture).mockImplementationOnce(async (cuts, strip) => ({
      blob: new Blob(["png"], { type: "image/png" }),
      size: pictureSize(
        cuts.map((c) => c.region),
        strip,
      ),
    }));
    const ctx = setup(output);
    const costs = await estimateCosts(ctx);
    const { text, image } = buildBundle(ctx);
    const pic = await image;
    expect(costs[output]).toBe((pic ? imageTokens(pic.size) : 0) + textTokens((await text) ?? ""));
  });
});

describe("copyBundle: what lands on the clipboard per output", () => {
  async function typesOf(output: Output): Promise<string[]> {
    const items: { parts: Record<string, Promise<Blob>> }[] = [];
    vi.stubGlobal("navigator", { clipboard: { write: vi.fn(async (list: typeof items) => items.push(...list)) } });
    vi.stubGlobal("ClipboardItem", class { constructor(public parts: Record<string, Promise<Blob>>) {} });
    await copyBundle(setup(output));
    expect(items).toHaveLength(1);
    return Object.keys(items[0]?.parts ?? {}).sort();
  }

  it.each([
    ["picture", ["image/png", "text/plain"]],
    ["printed", ["image/png", "text/plain"]],
    ["text", ["text/plain"]],
    ["image", ["image/png"]],
  ] as const)("%s: one item holding %j", async (output, types) => {
    expect(await typesOf(output)).toEqual(types);
  });
});

describe("copyFlow", () => {
  let said: { message: string; kind?: "ok" | "error"; action?: { label: string; run: () => void } }[];
  let flashed: string[];

  beforeEach(() => {
    said = [];
    flashed = [];
  });

  function flow(ctx: ReturnType<typeof setup>) {
    const hooks = () => ({
      changesOf: () => [],
      onPick: () => {},
      onRemove: () => {},
      park: () => () => {},
      togglePanel: () => "no-pick" as const,
      panelFor: () => null,
      editsOf: () => null,
      replay: () => {},
    });
    const say = (message: string, kind?: "ok" | "error", action?: { label: string; run: () => void }) =>
      said.push({ message, kind, action });
    const update = (change: () => void) => change();
    const { clear } = createHistory({ state: ctx.state, hooks, say, update });
    return copyFlow({
      state: ctx.state,
      host: ctx.host,
      hooks,
      say,
      flash: (m) => flashed.push(m),
      update,
      setOutput: (o) => (ctx.state.output = o),
      clear,
    });
  }

  it("clear after copy empties the page, and Undo brings the marks back", async () => {
    const ctx = setup("text");
    ctx.state.clearAfterCopy = true;
    const write = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { write } });
    vi.stubGlobal("ClipboardItem", class { constructor(public parts: unknown) {} });
    const before = ctx.state.marks.slice();
    flow(ctx).copy();
    await vi.waitFor(() => expect(flashed.length).toBe(1));
    expect(flashed[0]).toMatch(/^Copied · 1 mark · ≈\d+ tok$/);
    expect(ctx.state.marks).toEqual([]);
    const undo = said.find((s) => s.action?.label === "Undo");
    undo?.action?.run();
    expect(ctx.state.marks).toEqual(before);
  });

  it("the preview sends the very result, and a refused tab says why", async () => {
    const ctx = setup("picture");
    const sent: unknown[] = [];
    const sendMessage = async (m: unknown) => {
      sent.push(m);
      return { ok: false, error: "no window" };
    };
    vi.stubGlobal("chrome", { runtime: { sendMessage } });
    await flow(ctx).preview();
    expect(sent[0]).toMatchObject({ type: "preview", text: expect.stringContaining("[1] comment"), output: "picture" });
    // Both parts count: the 10×10 picture's one token and the text's.
    const { text, tokens } = sent[0] as { text: string; tokens: number };
    expect(tokens).toBe(1 + Math.ceil(text.length / 3.3));
    expect((sent[0] as { png: string }).png).toMatch(/^data:image\/png;base64,/);
    expect(said.at(-1)?.message).toBe("The preview did not open: no window");
  });

  it("a crop larger than the screen opens the preview and says plainly what to do, never as a failure", async () => {
    const ctx = setup("picture");
    ctx.state.marks = [{ kind: "crop", el: null, rect: { x: 0, y: 0, w: 300, h: innerHeight + 400 } }];
    const sent: unknown[] = [];
    const sendMessage = async (m: unknown) => {
      sent.push(m);
      return { ok: true };
    };
    vi.stubGlobal("chrome", { runtime: { sendMessage } });
    await flow(ctx).preview();
    expect(sent).toHaveLength(1);
    expect(said).toEqual([{ message: expect.stringMatching(/^Crop A is larger than the screen/), kind: undefined, action: undefined }]);
    expect(said[0]?.message).not.toMatch(/fail/i);
    expect(await buildBundle(ctx).text).toContain("crop A · frame 300×");
  });
});
