// What each output of Copy will cost, before copying, so the menu can show it (Edvard,
// 2026-11-18: "when click copy they can select which to copy"). Pure: the regions and the
// bundle's texts in, tokens out. Pictures are priced as Claude prices them (w×h/750), text at about one
// token per 3.3 characters (code-like lines, paths).

import { type Size, imageTokens } from "../shared/geometry";
import type { Output } from "../shared/output";
import { type Region, stackRegions } from "./layout";
import { STRIP, wrapLines } from "./strip";

/** The strip's monospace width per character at 14 px. */
const CHAR_PX = 8.4;

export type Costs = Record<Output, number>;

export const textTokens = (text: string) => Math.ceil(text.length / 3.3);

/** What a copy costs the agent: its picture and its text, each part that is there. */
export const tokensOf = (image: Size | null, text: string) => (image ? imageTokens(image) : 0) + textTokens(text);

/** A picture's size: the regions stacked, with the strip text under them when given. */
export function pictureSize(regions: readonly Region[], strip: string | null): Size {
  const lines = (width: number) => (strip ? wrapLines(strip, Math.floor((width - 2 * STRIP.pad) / CHAR_PX)).length : 0);
  const stack = stackRegions(regions, strip === null ? null : lines);
  return { w: stack.width, h: stack.height };
}

/** The bundle's texts: the full form and the full form beside a picture that prints the task,
 *  each naming the size of the picture it goes with; the compact form copied alone, and the
 *  compact form printed on a picture. */
export type Texts = { full: (image: Size | null) => string; beside: (image: Size | null) => string; compact: string; strip: string };

/** Each output's cost: every part it puts on the clipboard, the picture and the text alike. */
export function costsOf(regions: readonly Region[] | null, texts: Texts): Costs {
  const sizeOf = (strip: string | null) => (regions ? pictureSize(regions, strip) : null);
  const bare = sizeOf(null);
  const printed = sizeOf(texts.strip);
  return {
    picture: tokensOf(bare, texts.full(bare)),
    text: tokensOf(null, texts.compact),
    image: tokensOf(bare, ""),
    printed: tokensOf(printed, texts.beside(printed)),
  };
}
