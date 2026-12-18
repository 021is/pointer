// S130: the switch is said, not swallowed. Which refusal Pointer is looking at decides which line
// the badge carries, and the lines themselves are the tower's words — these cases hold both, so a
// later edit cannot quietly shorten them or send a person to flip a switch that cannot help.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BLOCKED_LINE,
  FILE_ACCESS_LINE,
  LOCAL_FILES_PART,
  detailsUrl,
  refusalOf,
} from "../src/shared/local-files";

/** What Chrome answered, word for word, in Chromium 161 (measured with the shipped manifest). */
const NO_HOST = new Error("Cannot access contents of the page. Extension manifest must request permission to access the respective host.");
const CHROME_PAGE = new Error("Cannot access a chrome:// URL");

describe("which refusal this is", () => {
  it("is the local file when the page is one and the switch is off", () => {
    expect(refusalOf("file:///home/me/drawings/logo.svg", NO_HOST, false)).toBe("local-file");
  });

  it("is the local file when Chrome hid the url and the switch is off: the click would have granted an http page", () => {
    expect(refusalOf(undefined, NO_HOST, false)).toBe("local-file");
  });

  it("is blocked on a chrome:// page, even with the switch off: that switch cannot help there", () => {
    expect(refusalOf("chrome://settings/", NO_HOST, false)).toBe("blocked");
    expect(refusalOf(undefined, CHROME_PAGE, false)).toBe("blocked");
  });

  it("is blocked where the switch is already on: the Web Store, the PDF viewer, an unknown page", () => {
    expect(refusalOf(undefined, NO_HOST, true)).toBe("blocked");
    expect(refusalOf("https://chromewebstore.google.com/", NO_HOST, true)).toBe("blocked");
    expect(refusalOf("file:///home/me/book.pdf", NO_HOST, true)).toBe("blocked");
  });
});

describe("the words, as the tower wrote them", () => {
  it("names the switch exactly as Chrome writes it, capitals and all", () => {
    expect(FILE_ACCESS_LINE).toBe(
      "Chrome keeps every extension off files from your computer until you turn on Allow access to file URLs in Pointer details.",
    );
  });

  it("says nothing about a switch where Chrome blocks the page outright", () => {
    expect(BLOCKED_LINE).toBe("Chrome blocks every extension on this page, so Pointer cannot run here.");
    expect(BLOCKED_LINE).not.toMatch(/file URLs|details/i);
  });

  it("carries no raw Chrome error into what a person reads", () => {
    for (const line of [FILE_ACCESS_LINE, BLOCKED_LINE]) expect(line).not.toMatch(/Error|Cannot access/);
  });

  it("points at this extension's own Details page", () => {
    expect(detailsUrl("abcdefghijklmnop")).toBe("chrome://extensions/?id=abcdefghijklmnop");
  });
});

describe("the first-run page", () => {
  const page = readFileSync("welcome.html", "utf8");
  const text = page.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

  it("explains the switch once, in the tower's words, and nowhere twice", () => {
    expect(text.split(FILE_ACCESS_LINE)).toHaveLength(2);
    // The "Is it working?" table keeps its own `A file:// page` row — a symptom to look up, with
    // the click path, not a second copy of the explanation.
    expect(text).not.toContain("Opening a file from your computer?");
  });

  it("has the part the badge opens, with the line and its action in it", () => {
    expect(page).toContain(`id="${LOCAL_FILES_PART}"`);
    expect(text).toContain("Chrome keeps every extension off files from your computer until you turn on Allow access to file URLs in Pointer details.");
    // The button's words live in welcome.html, the one place they are shown; this is what holds
    // them to the tower's wording.
    expect(page).toMatch(/<button id="open-details"[^>]*>Open Pointer details<\/button>/);
  });
});
