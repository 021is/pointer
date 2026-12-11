// Copy's chosen output, kept for the person (Edvard, 2026-12-11): one choice for every site and tab,
// across reloads and restarts, in chrome.storage.local (a content script reads it itself), read
// when the bar starts. A new install starts on DEFAULT_OUTPUT. A choice that can't be read or kept
// leaves the bar working on the default, and the failure is said in the console.

import { DEFAULT_OUTPUT, type Output, isOutput } from "../shared/output";

const KEY = "copy:output";

/** The choice kept or last read on this page; null until read, so nothing is written before. */
let kept: Output | null = null;

/** The kept choice, or the default when none is kept or it can't be read. */
export async function loadOutput(): Promise<Output> {
  let output = DEFAULT_OUTPUT;
  try {
    const value = (await chrome.storage.local.get(KEY))[KEY];
    if (isOutput(value)) output = value;
    else if (value !== undefined) console.warn("Pointer: the kept Copy choice is unreadable:", value);
  } catch (err) {
    console.warn("Pointer: the kept Copy choice could not be read:", err);
  }
  kept = output;
  return output;
}

/** At the bar's start: the kept choice is used, unless one was made while it was read; that one
 *  wins and is kept. */
export async function restoreOutput(current: () => Output, use: (o: Output) => void): Promise<void> {
  const before = current();
  const read = await loadOutput();
  if (current() === before) use(read);
  else keepOutput(current());
}

/** Called on every paint: writes the choice only once it was read and only when it changed. */
export function keepOutput(output: Output): void {
  if (kept === null || output === kept) return;
  kept = output;
  chrome.storage.local.set({ [KEY]: output }).catch((err: unknown) => console.warn("Pointer: the Copy choice was not kept:", err));
}
