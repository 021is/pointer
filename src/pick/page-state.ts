// The page's state and the element's (S71 item 5): the theme the user saw, a dialog or menu left
// open, and the element's own state (disabled, selected…). The agent checks its change in that same
// state. Hover is not told: the user's pointer is on Pointer's own layer when a copy is made.

import { nameOf } from "./hooks";

const OPEN_MAX = 2;
const LABEL_MAX = 40;

const flat = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const clipped = (s: string) => (s.length <= LABEL_MAX ? s : `${s.slice(0, LABEL_MAX - 1)}…`);

/** Shown: not hidden by an attribute or by `display: none` / `visibility: hidden` up its tree. */
function shown(el: Element): boolean {
  if (el.closest("[hidden], [aria-hidden='true']")) return false;
  if (el instanceof HTMLDialogElement && !el.open) return false;
  for (let n: Element | null = el; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.display === "none" || s.visibility === "hidden") return false;
  }
  return true;
}

/** The colour channels of a CSS colour, or null when it is see-through or unreadable. */
function rgb(color: string): [number, number, number] | null {
  const m = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (m) return m[4] !== undefined && Number(m[4]) === 0 ? null : [Number(m[1]), Number(m[2]), Number(m[3])];
  const hex = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return hex ? [Number.parseInt(hex[1] ?? "0", 16), Number.parseInt(hex[2] ?? "0", 16), Number.parseInt(hex[3] ?? "0", 16)] : null;
}

/** Dark or light, from what the page paints behind its content; the system's choice when it paints nothing. */
function theme(): string {
  for (const el of [document.body, document.documentElement]) {
    const c = el && rgb(getComputedStyle(el).backgroundColor);
    if (c) return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 128 ? "dark theme" : "light theme";
  }
  return matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark theme" : "light theme";
}

/** A dialog's own name: its label, or its first heading. */
function dialogName(d: Element): string {
  const by = d.getAttribute("aria-labelledby");
  const label = flat(d.getAttribute("aria-label")) || flat(by && document.getElementById(by)?.textContent) || flat(d.querySelector("h1,h2,h3,h4,[role=heading]")?.textContent);
  return label ? `dialog "${clipped(label)}" open` : "a dialog open";
}

/** The theme, then each dialog and menu left open (named by its title or the button that opened it). */
export function pageState(): string[] {
  const dialogs = [...document.querySelectorAll("dialog[open], [role=dialog], [role=alertdialog], [aria-modal=true]")].filter(shown);
  const triggers = [...document.querySelectorAll("[aria-expanded=true][aria-haspopup]:not([aria-haspopup=false])")].filter(shown);
  const menus = triggers.map((t) => {
    const name = nameOf(t);
    return name ? `menu "${clipped(name)}" open` : "a menu open";
  });
  if (!menus.length && [...document.querySelectorAll("[role=menu], [role=listbox]")].some(shown)) menus.push("a menu open");
  return [theme(), ...dialogs.slice(0, OPEN_MAX).map(dialogName), ...menus.slice(0, OPEN_MAX)];
}

const on = (el: Element, attr: string) => {
  const v = el.getAttribute(attr);
  return v !== null && v !== "false";
};

/** The element's own state, in words: "disabled", "selected, open"; undefined when it has none. */
export function elementState(el: Element): string | undefined {
  const states = [
    (("disabled" in el && el.disabled === true) || on(el, "aria-disabled")) && "disabled",
    (on(el, "aria-selected") || (el instanceof HTMLOptionElement && el.selected)) && "selected",
    ((el instanceof HTMLInputElement && el.checked) || on(el, "aria-checked")) && "checked",
    on(el, "aria-pressed") && "pressed",
    on(el, "aria-current") && "current",
    el.getAttribute("aria-expanded") === "true" && "open",
    on(el, "aria-invalid") && "invalid",
  ].filter((s): s is string => !!s);
  return states.length ? states.join(", ") : undefined;
}
