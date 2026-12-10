// @vitest-environment happy-dom
// Pointer above a modal (S59): while a modal dialog is open the host lives inside it (outside, it
// is inert), back on the page when it closes or goes. The browser's side (hit-testing, focus,
// the top layer's order) is checked in Chromium on a test page with showModal() and a popover.
import { afterEach, describe, expect, it } from "vitest";
import { HOST_CSS, keepOnTop } from "../src/ui/top-layer";

const settle = () => new Promise((r) => setTimeout(r, 0));
const host = () => {
  const h = document.createElement("pointer-overlay");
  h.style.cssText = HOST_CSS;
  return h;
};

afterEach(() => {
  document.body.innerHTML = "";
  for (const h of document.querySelectorAll("pointer-overlay")) h.remove();
});

describe("keepOnTop", () => {
  it("puts the host on the page when started, and takes it away when stopped", () => {
    const h = host();
    const top = keepOnTop(h, (d) => d.open);
    top.start();
    expect(h.parentNode).toBe(document.documentElement);
    top.stop();
    expect(h.isConnected).toBe(false);
  });

  it("moves the host into a modal dialog the page opens, and back when it closes", async () => {
    const h = host();
    const top = keepOnTop(h, (d) => d.open);
    top.start();
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    await settle();
    expect(h.parentNode).toBe(dialog);
    expect(dialog.open).toBe(true); // never closes the page's dialog
    dialog.removeAttribute("open");
    await settle();
    expect(h.parentNode).toBe(document.documentElement);
    top.stop();
  });

  it("comes back to the page when the page removes the open dialog with the host in it", async () => {
    const h = host();
    const top = keepOnTop(h, (d) => d.open);
    top.start();
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    await settle();
    dialog.remove();
    await settle();
    expect(h.parentNode).toBe(document.documentElement);
    top.stop();
  });

  it("leaves a dialog opened with show() alone: it makes nothing inert", async () => {
    const h = host();
    const top = keepOnTop(h, () => false);
    top.start();
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    await settle();
    expect(h.parentNode).toBe(document.documentElement);
    top.stop();
  });

  it("does nothing once stopped", async () => {
    const h = host();
    const top = keepOnTop(h, (d) => d.open);
    top.start();
    top.stop();
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    await settle();
    expect(h.isConnected).toBe(false);
  });
});
