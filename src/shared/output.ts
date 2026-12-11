// What Copy gives, chosen in Copy's menu: one home for the outputs and their words, read by the
// bar, the preview page and the service worker's check of a preview.

/**
 * picture: the picture of the marked parts, with the words as text beside it.
 * text: the compact words only. image: the picture alone. printed (the default): the picture with
 * the words printed under it too, for a chat that keeps only the picture of a paste, and the text
 * beside it.
 */
export type Output = "picture" | "text" | "image" | "printed";

/** A new install's output, and where Picture goes back to from Text (Edvard, 2026-12-11, his pick
 *  after pasting into Claude web, ChatGPT web and the Airport chat: each kept only one part of a
 *  picture + text paste, so the words go on the picture too). */
export const DEFAULT_OUTPUT: Output = "printed";

/** The menu's order. */
export const OUTPUTS: readonly Output[] = ["picture", "text", "image", "printed"];

/** The menu's words. */
export const OUTPUT_LABEL: Readonly<Record<Output, string>> = {
  picture: "Picture + text",
  text: "Text only",
  image: "Picture only",
  printed: "Picture with text on it",
};

/** A small second line under a menu row, where its label alone can mislead (Edvard, 2026-12-11:
 *  most chats keep only one part of a two-part paste). */
export const OUTPUT_HINT: Readonly<Partial<Record<Output, string>>> = {
  picture: "Two parts. For chats that keep both, like 021 Airport.",
};

/** Copy's own words beside the Picture|Text switch: only what the switch can't say. */
export const OUTPUT_SHORT: Readonly<Record<Output, string>> = {
  picture: "",
  text: "",
  image: OUTPUT_LABEL.image,
  printed: "Text on picture",
};

export const isOutput = (v: unknown): v is Output => OUTPUTS.includes(v as Output);
