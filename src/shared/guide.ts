// The reading guide (S71 item 8): the copy's task is one line; how to read a Pointer copy is a
// short block the person switches off once a chat has it. One home for its words: the Copy menu's
// row and the block an agent reads.

/** A new install prints the guide. */
export const DEFAULT_GUIDE = true;

/** The Copy menu's row and its second line. */
export const GUIDE_LABEL = "How to read a Pointer copy";
export const GUIDE_HINT = "A short guide for the agent. Turn it off once a chat has it.";

/** What the agent reads, under the task line, when the guide is on. */
export const GUIDE_TEXT =
  'How to read: [n] "…" is the user\'s words (one or two words: say how you read them). "find:" leads to the code, surest first: file:line (A › B: the app\'s A renders the shared B), test id, role "name", words to search (then translation files), where it sits, css last. A shared part (A › B, alike): ask the user first, everywhere or only here? An idea?: critique as a UI/UX expert, what\'s wrong and why, 2–3 fixes, best first.';

/** The guide as kept in storage. */
export type GuideKept = "on" | "off";
export const isGuideKept = (v: unknown): v is GuideKept => v === "on" || v === "off";
