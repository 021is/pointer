// Pointer above anything the page opens (Edvard, S59, 2026-12-10: "so it doesn't conflict with
// input of airport or any modal that is open"). No z-index can do it: a <dialog> opened with
// showModal(), a popover and a fullscreen element sit in the browser's top layer, above every
// z-index, and a modal dialog makes the rest of the page inert: no press, no focus. A popover
// shown again after the dialog is still inert (proven in Chromium on a test page, TF560). So the
// host is a manual popover, shown again, on top, each time the page opens or closes something in
// the top layer, and while a modal dialog is open it lives inside that dialog, which is not inert.
// It never takes the focus (no autofocus) and never closes the page's dialog.

export type TopLayer = { start: () => void; stop: () => void; raise: () => void };

const POPOVER = typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;

/** Chromium's own: a dialog opened with showModal(), not with show(). */
const modalNow = (d: HTMLDialogElement) => {
  try {
    return d.matches(":modal");
  } catch {
    return false; // a browser without :modal
  }
};

/** The host's style: fixed over the seen page, passing presses through, with a popover's own
 *  box (margin, border, padding, size, background) undone. */
export const HOST_CSS =
  "position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;margin:0;border:0;padding:0;width:auto;height:auto;max-width:none;max-height:none;overflow:visible;background:transparent;color:inherit;";

export function keepOnTop(host: HTMLElement, isModal: (d: HTMLDialogElement) => boolean = modalNow): TopLayer {
  if (POPOVER) host.popover = "manual";

  /** The last open modal dialog in the page's order: the one on top of the others. */
  const modal = () => [...document.querySelectorAll("dialog")].filter((d) => d.open && isModal(d)).at(-1) ?? null;

  let on = false;
  function raise() {
    if (!on) return;
    const home = modal() ?? document.documentElement;
    if (host.parentNode !== home) home.append(host);
    if (!POPOVER) return;
    if (host.matches(":popover-open")) host.hidePopover();
    host.showPopover();
  }

  // A dialog opening or closing changes its open attribute; a popover fires toggle (not bubbling:
  // caught on the way down); fullscreen says so. Pointer's own toggle is not the page's. A dialog
  // the page removes takes the host with it: it comes back at once.
  const opened = new MutationObserver((changes) => {
    if (!host.isConnected || changes.some((c) => c.type === "attributes" && c.target instanceof HTMLDialogElement)) raise();
  });
  const onToggle = (e: Event) => {
    if (e.target !== host) raise();
  };

  return {
    raise,
    start() {
      on = true;
      raise();
      opened.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
      document.addEventListener("toggle", onToggle, true);
      document.addEventListener("fullscreenchange", raise);
    },
    stop() {
      on = false;
      opened.disconnect();
      document.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("fullscreenchange", raise);
      if (POPOVER && host.matches(":popover-open")) host.hidePopover();
      host.remove();
    },
  };
}
