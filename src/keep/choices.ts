// The person's choices, kept for them (Edvard, 2026-12-11: Copy's output "remembered once picked";
// 13:14Z, of every mode, "every time I refresh the page"): Copy's output, the last tool and the
// bar's way, one of each for every site and tab, across reloads and restarts, in
// chrome.storage.local (a content script reads it itself), read when the bar starts. A new install
// starts on DEFAULT_OUTPUT, Comment and the bar across. A choice that can't be read or kept leaves
// the bar working on its default, and the failure is said in the console.

import type { BarPlace } from "../shared/messages";
import { DEFAULT_OUTPUT, type Output, isOutput } from "../shared/output";
import { type Tool, initialState, isTool } from "../ui/state";

type Dir = BarPlace["dir"];
const isDir = (v: unknown): v is Dir => v === "row" || v === "column";

export type Choice<T extends string> = {
  /** The kept choice, or the default when none is kept or it can't be read. */
  load: () => Promise<T>;
  /** At the bar's start: the kept choice is used, unless one was made while it was read; that one
   *  wins and is kept. */
  restore: (current: () => T, use: (v: T) => void) => Promise<void>;
  /** Writes the choice only once it was read and only when it changed: safe on every paint. */
  keep: (v: T) => void;
};

function localChoice<T extends string>(key: string, valid: (v: unknown) => v is T, fallback: T, what: string): Choice<T> {
  /** The choice kept or last read on this page; null until read, so nothing is written before. */
  let kept: T | null = null;

  async function load(): Promise<T> {
    let value = fallback;
    try {
      const read = (await chrome.storage.local.get(key))[key];
      if (valid(read)) value = read;
      else if (read !== undefined) console.warn(`Pointer: the kept ${what} is unreadable:`, read);
    } catch (err) {
      console.warn(`Pointer: the kept ${what} could not be read:`, err);
    }
    kept = value;
    return value;
  }

  /** A write that fails, or storage gone under the page (the extension reloaded), is said, never thrown. */
  async function write(value: T): Promise<void> {
    try {
      await chrome.storage.local.set({ [key]: value });
    } catch (err) {
      console.warn(`Pointer: the ${what} was not kept:`, err);
    }
  }

  function keep(value: T): void {
    if (kept === null || value === kept) return;
    kept = value;
    void write(value);
  }

  async function restore(current: () => T, use: (v: T) => void): Promise<void> {
    const before = current();
    const read = await load();
    if (current() === before) use(read);
    else keep(current());
  }

  return { load, restore, keep };
}

export const outputChoice = localChoice("copy:output", isOutput, DEFAULT_OUTPUT, "Copy choice");
export const toolChoice = localChoice("choice:tool", isTool, initialState().tool, "tool");
/** Kept when the bar is turned (place-ask.ts); its spots stay per site, in the session. */
export const dirChoice = localChoice("choice:dir", isDir, "row", "bar's way");

type Chosen = { output: Output; tool: Tool; dir: Dir };

/** At the bar's start, all three at once. */
export function restoreChoices(current: () => Chosen, use: { [K in keyof Chosen]: (v: Chosen[K]) => void }): Promise<unknown> {
  return Promise.all([
    outputChoice.restore(() => current().output, use.output),
    toolChoice.restore(() => current().tool, use.tool),
    dirChoice.restore(() => current().dir, use.dir),
  ]);
}

/** On every paint: the output and the tool (the way is kept when the bar is turned). */
export function keepChoices(now: Omit<Chosen, "dir">): void {
  outputChoice.keep(now.output);
  toolChoice.keep(now.tool);
}
