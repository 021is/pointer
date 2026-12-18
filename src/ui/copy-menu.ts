// Copy as a split button (Edvard, 2026-11-18): a click copies the way you chose last; ▾ opens a
// menu with what each output costs before you choose, "clear after copy", and a preview in a new
// tab. The confirmation shows on the button itself, not as a toast over the bar.

import type { Costs } from "../capture/estimate";
import { html } from "../shared/html";
import { closeOnOutside } from "../shared/outside";
import { OUTPUTS, OUTPUT_HINT, OUTPUT_LABEL, OUTPUT_SHORT, type Output } from "../shared/output";
import { keepOnScreen } from "./on-screen";
import { GUIDE_HINT, GUIDE_LABEL } from "../shared/guide";
import type { CopyOption, State } from "./state";

export type CopyMenuParts = {
  copy: HTMLButtonElement;
  caret: HTMLButtonElement;
  copyAs: (o: Output) => void;
  preview: () => void;
  option: (name: CopyOption, on: boolean) => void;
  estimate: () => Promise<Costs>;
};

export type CopyMenu = {
  el: HTMLElement;
  toggle: () => void;
  /** Closes the menu; true when it was open. */
  close: () => boolean;
  update: (s: State) => void;
  flash: (message: string) => void;
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") =>
  Object.assign(html(tag), { className, textContent: text });

export function createCopyMenu(parts: CopyMenuParts): CopyMenu {
  const wrap = el("span", "copygroup");
  const { copy, caret } = parts;
  copy.classList.add("copy");
  caret.classList.add("caret");
  const mode = el("span", "mode");
  copy.append(mode);

  const menu = el("div", "menu");
  menu.hidden = true;
  menu.setAttribute("role", "menu");
  const items = new Map<Output, { row: HTMLButtonElement; cost: HTMLElement }>();
  for (const output of OUTPUTS) {
    const row = el("button", "item");
    row.type = "button";
    row.setAttribute("role", "menuitemradio");
    const cost = el("span", "cost", "…");
    const name = el("span", "name", OUTPUT_LABEL[output]);
    const hint = OUTPUT_HINT[output];
    if (hint) name.append(el("span", "hint", hint));
    row.append(el("span", "dot"), name, cost);
    row.addEventListener("click", () => {
      close();
      parts.copyAs(output);
    });
    items.set(output, { row, cost });
    menu.append(row);
  }
  /** An on/off row; a click turns it over. */
  const check = (option: CopyOption, label: string, hint = "") => {
    const row = el("button", "item check");
    row.type = "button";
    row.setAttribute("role", "menuitemcheckbox");
    const name = el("span", "name", label);
    if (hint) name.append(el("span", "hint", hint));
    row.append(el("span", "box"), name);
    row.addEventListener("click", () => parts.option(option, row.getAttribute("aria-checked") !== "true"));
    return row;
  };
  const clear = check("clearAfterCopy", "Clear after copy");
  const guide = check("guide", GUIDE_LABEL, GUIDE_HINT);
  const preview = el("button", "item");
  preview.type = "button";
  preview.append(el("span", "dot ghost"), el("span", "name", "Preview in a new tab"));
  preview.addEventListener("click", () => {
    close();
    parts.preview();
  });
  const why = el("p", "why");
  why.hidden = true;
  menu.append(why, el("div", "rule"), guide, clear, preview);
  menu.addEventListener("pointerdown", (e) => e.stopPropagation());
  wrap.append(copy, caret, menu);

  // ▾ may sit in the narrow bar's sheet, away from the menu (fit.ts): a press on it still toggles.
  const outside = closeOnOutside([wrap, caret], () => close());
  /** Closes the menu; true when it was open (Esc then does nothing else). */
  function close(): boolean {
    if (menu.hidden) return false;
    menu.hidden = true;
    caret.setAttribute("aria-expanded", "false");
    outside.unwatch();
    return true;
  }
  function open() {
    menu.hidden = false;
    caret.setAttribute("aria-expanded", "true");
    outside.watch();
    for (const { cost } of items.values()) cost.textContent = "…";
    why.hidden = true;
    keepOnScreen(menu);
    parts.estimate().then(
      (costs) => {
        for (const [o, { cost }] of items) cost.textContent = costs[o] ? `≈ ${costs[o]} tok` : "—";
      },
      (err: unknown) => {
        for (const { cost } of items.values()) cost.textContent = "?";
        why.textContent = `No cost estimate: ${err instanceof Error ? err.message : String(err)}`;
        why.hidden = false;
        // The reason makes the menu taller.
        if (!menu.hidden) keepOnScreen(menu);
      },
    );
  }

  let flashing = 0;
  const label = copy.querySelector(".label");
  return {
    el: wrap,
    close,
    toggle: () => (menu.hidden ? open() : close()),
    update(s) {
      mode.textContent = OUTPUT_SHORT[s.output] && `· ${OUTPUT_SHORT[s.output]}`;
      for (const [o, { row }] of items) row.setAttribute("aria-checked", String(o === s.output));
      clear.setAttribute("aria-checked", String(s.clearAfterCopy));
      guide.setAttribute("aria-checked", String(s.guide));
    },
    flash(message) {
      clearTimeout(flashing);
      copy.classList.add("flash");
      if (label) label.textContent = `✓ ${message}`;
      mode.hidden = true;
      flashing = window.setTimeout(() => {
        copy.classList.remove("flash");
        if (label) label.textContent = "Copy";
        mode.hidden = false;
      }, 2800);
    },
  };
}
