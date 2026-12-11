// What Copy gives, chosen in Copy's menu: one home for the outputs and their words, read by the
// bar, the preview page and the service worker's check of a preview.

/**
 * picture: the picture of the marked parts, with the words as text beside it (the default).
 * text: the compact words only. image: the picture alone. printed: the picture with the words
 * printed under it too, for a chat that keeps only the picture of a paste, and the text beside it.
 */
export type Output = "picture" | "text" | "image" | "printed";

/** The menu's order. */
export const OUTPUTS: readonly Output[] = ["picture", "text", "image", "printed"];

/** The menu's words. */
export const OUTPUT_LABEL: Readonly<Record<Output, string>> = {
  picture: "Picture + text",
  text: "Text only",
  image: "Picture only",
  printed: "Picture with text on it",
};

/** Copy's own words beside the Picture|Text switch: only what the switch can't say. */
export const OUTPUT_SHORT: Readonly<Record<Output, string>> = {
  picture: "",
  text: "",
  image: OUTPUT_LABEL.image,
  printed: "Text on picture",
};

export const isOutput = (v: unknown): v is Output => OUTPUTS.includes(v as Output);
