// A page opened from the computer, and the one switch Chrome keeps it behind.
//
// Chrome gives no extension a `file://` page until the person turns on *Allow access to file URLs*
// in that extension's Details. Until they do, the injection fails and Pointer has no bar to speak
// in, so the badge's tooltip and the first-run page carry the words instead (S130). The words are
// the tower's, 2026-12-18, placed verbatim: *Allow access to file URLs* is written exactly as
// Chrome writes it, because the person will be hunting for it with their eyes.

/** Said in the badge's tooltip, and on the first-run page's local-files part. */
export const FILE_ACCESS_LINE =
  "Chrome keeps every extension off files from your computer until you turn on Allow access to file URLs in Pointer details.";
/** The action beside that line. The person still flips the switch themself, as Chrome requires. */
export const FILE_ACCESS_ACTION = "Open Pointer details";
/** A page Chrome blocks outright (a chrome:// page, the Web Store, the PDF viewer): no switch helps
 *  here, so none is offered. The raw Chrome error stays in the console, never in these words. */
export const BLOCKED_LINE = "Chrome blocks every extension on this page, so Pointer cannot run here.";
/** The first-run page says it once, before the dead page rather than after it. */
export const FIRST_RUN_LINE =
  "Opening a file from your computer? Turn on Allow access to file URLs in Pointer details first: Chrome keeps every extension off local files until you do.";

/** The welcome page's local-files part, by name: the badge's path opens the page straight at it. */
export const LOCAL_FILES_PART = "local-files";

/** This extension's own Details page, where the switch is. */
export const detailsUrl = (id: string) => `chrome://extensions/?id=${id}`;

export type Refusal = "local-file" | "blocked";

/**
 * Which of the two refusals this is — the one the person can undo, or the one nobody can.
 *
 * What Chrome gives us to tell them apart, measured with the shipped manifest in Chromium
 * 161.0.8219.4: a `chrome://` page is refused by name ("Cannot access a chrome:// URL"), while a
 * local file with the switch off is refused with the same general sentence as any host the
 * extension was never granted ("Cannot access contents of the page…"). The tab's own `url` is read
 * only where the person's click on the icon granted `activeTab`, and that grant does not happen on
 * a `file://` page while the switch is off — so an unknown url, with the switch off, IS the local
 * file: an ordinary http(s) page was granted by the same click that ran this code.
 *
 * Never guess the other way: offering the file switch on a page Chrome blocks outright would send
 * the person to flip something that cannot help (S130 acceptance 4).
 */
export function refusalOf(url: string | undefined, error: unknown, fileAccess: boolean): Refusal {
  if (url) return url.startsWith("file:") && !fileAccess ? "local-file" : "blocked";
  if (String(error).includes("chrome://")) return "blocked";
  return fileAccess ? "blocked" : "local-file";
}
