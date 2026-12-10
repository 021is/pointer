// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { keyHandler, leavePageField } from "../src/ui/keyboard";
import { actions } from "./key-actions";

const press = (handler: (e: KeyboardEvent) => void, key: string) => {
  const e = new KeyboardEvent("keydown", { key, cancelable: true });
  document.body.dispatchEvent(e);
  handler(e);
  return e;
};

describe("keyHandler", () => {
  it("leaves Delete, Backspace, [ and ] to the page when no pasted image is under the mouse", () => {
    const run = actions(false);
    const handle = keyHandler(() => "pick", run).keydown;
    for (const key of ["Delete", "Backspace", "[", "]"]) expect(press(handle, key).defaultPrevented).toBe(false);
    expect(run.remove).not.toHaveBeenCalled();
    expect(run.see).not.toHaveBeenCalled();
  });

  it("takes them over a pasted image", () => {
    const run = actions(true);
    const handle = keyHandler(() => "pick", run).keydown;
    expect(press(handle, "Delete").defaultPrevented).toBe(true);
    press(handle, "[");
    expect(run.remove).toHaveBeenCalledOnce();
    expect(run.see).toHaveBeenCalledWith(-1);
  });

  it("Cmd+V and Ctrl+V outside a field steer the paste to Pointer and leave the key alone (macOS)", () => {
    const run = actions(false);
    const handle = keyHandler(() => "pick", run).keydown;
    for (const mods of [{ metaKey: true }, { ctrlKey: true }]) {
      const e = new KeyboardEvent("keydown", { key: "v", cancelable: true, ...mods });
      handle(e);
      expect(e.defaultPrevented).toBe(false);
    }
    expect(run.beforePaste).toHaveBeenCalledTimes(2);
  });

  it("plain V and Alt+Cmd+V are not a paste", () => {
    const run = actions(false);
    const handle = keyHandler(() => "pick", run).keydown;
    handle(new KeyboardEvent("keydown", { key: "v", cancelable: true }));
    handle(new KeyboardEvent("keydown", { key: "v", metaKey: true, altKey: true, cancelable: true }));
    expect(run.beforePaste).not.toHaveBeenCalled();
    expect(run.tool).toHaveBeenCalledWith("page");
  });

  it("Shift+Delete (⇧⌫) clears everything with any tool, and is kept from the page", () => {
    const run = actions(false);
    const e = new KeyboardEvent("keydown", { key: "Backspace", shiftKey: true, cancelable: true });
    keyHandler(() => "comment", run).keydown(e);
    expect(e.defaultPrevented).toBe(true);
    expect(run.clear).toHaveBeenCalledOnce();
    expect(run.remove).not.toHaveBeenCalled();
  });

  it("Shift+Delete clears from inside a part that keeps its own keys (an open menu), outside a field (S59)", () => {
    const run = actions(false);
    const menu = document.createElement("div");
    menu.setAttribute("data-own-keys", "");
    const item = menu.appendChild(document.createElement("button"));
    document.body.append(menu);
    const handle = keyHandler(() => "box", run).keydown;
    const at = (key: string, shiftKey: boolean) => {
      const e = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });
      item.addEventListener("keydown", handle, { once: true });
      item.dispatchEvent(e);
      return e;
    };
    expect(at("Backspace", true).defaultPrevented).toBe(true);
    expect(at("Delete", true).defaultPrevented).toBe(true);
    expect(run.clear).toHaveBeenCalledTimes(2);
    // Its other keys stay its own.
    at("b", false);
    expect(run.tool).not.toHaveBeenCalled();
    menu.remove();
  });

  it("a press on Pointer's layer leaves the page's field, so Shift+Delete then clears (S59)", () => {
    const host = document.body.appendChild(document.createElement("pointer-overlay"));
    const field = document.body.appendChild(document.createElement("textarea"));
    const link = document.body.appendChild(Object.assign(document.createElement("a"), { href: "#x" }));
    field.focus();
    leavePageField(host);
    expect(document.activeElement).not.toBe(field);
    link.focus();
    leavePageField(host);
    expect(document.activeElement).toBe(link); // not a field: left alone
    for (const el of [host, field, link]) el.remove();
  });

  it("Shift+Backspace in a field is the field's", () => {
    const run = actions(false);
    const field = document.body.appendChild(document.createElement("textarea"));
    const e = new KeyboardEvent("keydown", { key: "Backspace", shiftKey: true, bubbles: true, cancelable: true });
    field.addEventListener("keydown", keyHandler(() => "box", run).keydown, { once: true });
    field.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    expect(run.clear).not.toHaveBeenCalled();
    field.remove();
  });

  it("I flips the output switch", () => {
    const run = actions(false);
    press(keyHandler(() => "pen", run).keydown, "i");
    expect(run.image).toHaveBeenCalledOnce();
  });
});
