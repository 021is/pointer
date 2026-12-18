// The service worker's install hook, on a mocked chrome: the welcome page opens on a first
// install only, and a failure to open it is logged with its cause.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Listener = (details: { reason: string }) => void;

function mockChrome(create: (props: { url: string }) => Promise<unknown>, shortcut = "Alt+P") {
  const installed: Listener[] = [];
  const noop = { addListener: () => {} };
  const setTitle = vi.fn(async () => {});
  vi.stubGlobal("chrome", {
    action: { onClicked: noop, setTitle },
    commands: { getAll: async () => [{ name: "_execute_action", shortcut }] },
    runtime: {
      onInstalled: { addListener: (fn: Listener) => installed.push(fn) },
      onMessage: noop,
      getURL: (path: string) => `chrome-extension://pointer-id/${path}`,
    },
    tabs: { create, onRemoved: noop },
  });
  return Object.assign(installed, { setTitle });
}

async function loadWorker() {
  vi.resetModules();
  await import("../src/background");
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("install opens the welcome page", () => {
  it("opens welcome.html on a first install", async () => {
    const create = vi.fn(async () => ({}));
    const installed = mockChrome(create);
    await loadWorker();
    for (const fn of installed) fn({ reason: "install" });
    expect(create).toHaveBeenCalledWith({ url: "chrome-extension://pointer-id/welcome.html" });
  });

  it("stays quiet on an update or a reload that kept a shortcut", async () => {
    const create = vi.fn(async () => ({}));
    const installed = mockChrome(create);
    await loadWorker();
    for (const fn of installed) fn({ reason: "update" });
    await new Promise((r) => setTimeout(r, 0));
    expect(create).not.toHaveBeenCalled();
  });

  it("opens the shortcut part of the welcome page when an update left no shortcut", async () => {
    const create = vi.fn(async () => ({}));
    const installed = mockChrome(create, "");
    await loadWorker();
    for (const fn of installed) fn({ reason: "update" });
    await vi.waitFor(() => expect(create).toHaveBeenCalledWith({ url: "chrome-extension://pointer-id/welcome.html#shortcut" }));
  });

  it("logs why when the page cannot open", async () => {
    const installed = mockChrome(async () => {
      throw new Error("no window");
    });
    await loadWorker();
    for (const fn of installed) fn({ reason: "install" });
    await new Promise((r) => setTimeout(r, 0));
    expect(console.error).toHaveBeenCalledWith("Pointer: the welcome page did not open:", expect.any(Error));
  });
});

/** A page Chrome refuses to inject, with the switch in Pointer's Details either way. The click on
 *  the icon is the person's; everything else here is what the worker does with the refusal. */
function mockRefusingChrome(refusal: { url?: string; message: string; fileAccess: boolean }) {
  const clicked: ((tab: { id: number; url?: string }) => void)[] = [];
  const noop = { addListener: () => {} };
  const calls = {
    create: vi.fn(async () => ({})),
    setTitle: vi.fn(async () => {}),
    setBadgeText: vi.fn(async () => {}),
    setBadgeBackgroundColor: vi.fn(async () => {}),
  };
  vi.stubGlobal("chrome", {
    action: {
      onClicked: { addListener: (fn: (tab: { id: number; url?: string }) => void) => clicked.push(fn) },
      setTitle: calls.setTitle,
      setBadgeText: calls.setBadgeText,
      setBadgeBackgroundColor: calls.setBadgeBackgroundColor,
    },
    commands: { getAll: async () => [{ name: "_execute_action", shortcut: "Alt+P" }] },
    extension: { isAllowedFileSchemeAccess: async () => refusal.fileAccess },
    runtime: {
      onInstalled: noop,
      onMessage: noop,
      getURL: (path: string) => `chrome-extension://pointer-id/${path}`,
    },
    scripting: {
      executeScript: async () => {
        throw new Error(refusal.message);
      },
    },
    tabs: { create: calls.create, onRemoved: noop },
  });
  const click = () => {
    for (const fn of clicked) fn({ id: 7, url: refusal.url });
  };
  return { click, ...calls };
}

describe("what the icon says when Chrome refuses the page", () => {
  const NO_HOST = "Cannot access contents of the page. Extension manifest must request permission to access the respective host.";

  it("on a file from the computer: the switch is named, and the page that says it opens", async () => {
    const chrome = mockRefusingChrome({ url: "file:///home/me/drawings/logo.svg", message: NO_HOST, fileAccess: false });
    await loadWorker();
    chrome.click();
    await vi.waitFor(() => expect(chrome.create).toHaveBeenCalledWith({ url: "chrome-extension://pointer-id/welcome.html#local-files" }));
    expect(chrome.setBadgeText).toHaveBeenCalledWith({ tabId: 7, text: "!" });
    expect(chrome.setTitle).toHaveBeenCalledWith({
      tabId: 7,
      title: "Chrome keeps every extension off files from your computer until you turn on Allow access to file URLs in Pointer details.",
    });
  });

  it("on a page Chrome blocks outright: no switch offered and no page opened, since neither helps", async () => {
    const chrome = mockRefusingChrome({ url: "chrome://settings/", message: "Cannot access a chrome:// URL", fileAccess: false });
    await loadWorker();
    chrome.click();
    await vi.waitFor(() =>
      expect(chrome.setTitle).toHaveBeenCalledWith({ tabId: 7, title: "Chrome blocks every extension on this page, so Pointer cannot run here." }),
    );
    expect(chrome.setBadgeText).toHaveBeenCalledWith({ tabId: 7, text: "!" });
    expect(chrome.create).not.toHaveBeenCalled();
  });

  it("keeps Chrome's own words out of what the person reads, and in the console", async () => {
    const chrome = mockRefusingChrome({ url: "file:///home/me/a.svg", message: NO_HOST, fileAccess: false });
    await loadWorker();
    chrome.click();
    await vi.waitFor(() => expect(console.error).toHaveBeenCalledWith("Pointer: Chrome refused this page:", expect.any(Error)));
    for (const [{ title }] of chrome.setTitle.mock.calls as unknown as [{ title: string }][]) {
      expect(title).not.toMatch(/Cannot access/);
    }
  });
});

describe("the icon's tooltip names the shortcut Chrome has now", () => {
  it("as Chrome writes it on a Mac", async () => {
    const { setTitle } = mockChrome(async () => ({}), "⌃⇧P");
    await loadWorker();
    await vi.waitFor(() => expect(setTitle).toHaveBeenCalledWith({ title: "Pointer (⌃⇧P)" }));
  });

  it("says where to set one when none is set", async () => {
    const { setTitle } = mockChrome(async () => ({}), "");
    await loadWorker();
    await vi.waitFor(() =>
      expect(setTitle).toHaveBeenCalledWith({ title: "Pointer (no shortcut: set one in chrome://extensions/shortcuts)" }),
    );
  });
});
