// The bundle as the agent reads it: short markdown lines, no JSON (fewer tokens, same meaning).
// Every line earns its place: what is unknown says why, what is empty is left out.

import { imageTokens } from "../shared/geometry";
import type { Bundle, ComponentInfo, CropInfo, CropShown, DrawingSummary, ElementInfo, PinInfo, ShapeNote, Source } from "./types";

/** A parameter one of whose name's parts is one of these words may carry a credential: its value is
 *  hidden, the name stays. A name's parts are split at `_`, `-`, `.` and camelCase, in any case:
 *  `auth_token`, `api_key`, `sessionId` and `relayState` are hidden, while `author` and `keyword`
 *  are shown. Best-effort: a secret under a name with none of these parts is shown, and so is a
 *  whole word not listed (the spelled-out forms below are the common ones). */
const SECRET_WORDS: ReadonlySet<string> = new Set([
  "token",
  "secret",
  "key",
  "code",
  "otp",
  "ticket",
  "magic",
  "reset",
  "sig",
  "auth",
  "session",
  "pass",
  "jwt",
  "nonce",
  "state",
  // Whole words people write as one part.
  "password",
  "passwd",
  "pwd",
  "passphrase",
  "signature",
  "authorization",
  "credential",
  "credentials",
  "apikey",
  "sessionid",
]);

/** `refresh_Token` → refresh, token; `APIKey` → api, key; `x-sig.v2` → x, sig, v2. */
const nameParts = (name: string): string[] =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[\s_.-]+/)
    .filter(Boolean);

const isSecret = (name: string) => nameParts(name).some((part) => SECRET_WORDS.has(part));

const decoded = (name: string) => {
  try {
    return decodeURIComponent(name);
  } catch {
    return name; // a malformed %-escape is judged as written
  }
};

/** `a=1&b=2` with each secret's value hidden; the rest exactly as written. */
const hideSecrets = (params: string) =>
  params
    .split("&")
    .map((pair) => {
      const at = pair.indexOf("=");
      return at > 0 && isSecret(decoded(pair.slice(0, at))) ? `${pair.slice(0, at)}=…` : pair;
    })
    .join("&");

/** The page's full address, query and hash (Edvard, S59: the page a paste names is the page he
 *  saw), as it goes into a chat: a value named like a secret is hidden, a user:password dropped. */
export function safeUrl(href: string): string {
  const u = new URL(href);
  const query = u.search ? `?${hideSecrets(u.search.slice(1))}` : "";
  const hash = u.hash.includes("=") ? `#${hideSecrets(u.hash.slice(1))}` : u.hash;
  return u.origin + u.pathname + query + hash;
}

const TEXT_MAX = 80;
const CLASS_MAX = 160;

export function clip(s: string, max: number): string {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`;
}

export function formatSource(s: Source): string {
  if (s.line === undefined) return s.file;
  return s.column === undefined ? `${s.file}:${s.line}` : `${s.file}:${s.line}:${s.column}`;
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export function formatDrawings(d: DrawingSummary): string | null {
  const parts = [
    d.arrows ? plural(d.arrows, "arrow") : "",
    d.boxes ? plural(d.boxes, "box", "boxes") : "",
    d.ellipses ? plural(d.ellipses, "ellipse") : "",
    d.pens ? plural(d.pens, "pen stroke") : "",
    ...d.texts.map((t) => `text "${clip(t, TEXT_MAX)}"`),
    d.pasted ? `${plural(d.pasted, "pasted image")} (a reference laid on the page, not the page)` : "",
  ].filter(Boolean);
  return parts.length ? `drawn: ${parts.join(", ")}` : null;
}

/** Who and where, on one line: "EventCard (src/…/EventCard.tsx:27)", or its selector with no file. */
function named(component: ComponentInfo, el: ElementInfo): string {
  const w = component.where;
  const where = w.kind === "found" ? formatSource(w.source) + (w.usedAt ? `, in ${fileOnly(w.usedAt)}` : "") : el.selector;
  return `${component.chain[0] ?? el.tag} (${where})`;
}

/**
 * What an idea asks, the same words every time, said once in the task line however many ideas
 * there are; each idea's own line keeps "idea?", which the rule that answers it keys on
 * (021is/code-rules PRINCIPLES § Messages from Pointer).
 */
export const IDEA_ASK =
  "An idea? [n] is a question, not a change: answer it as a UI/UX expert and design critic (what's wrong here and why, then 2–3 fixes, your recommendation first) and build nothing for it until the user picks.";

/** An idea and a gap are one line each, in the full form and the compact one alike. */
function oneLine(p: PinInfo): string | null {
  const note = p.note.trim();
  switch (p.kind) {
    case "idea":
      return `[${p.n}] idea? ${named(p.component, p.el)}${note ? ` · your thought: "${note}"` : ""}`;
    case "gap":
      return `[${p.n}] gap: ${p.px}px between ${named(p.component, p.el)} and ${named(p.other.component, p.other.el)}${note ? `; note: ${note}` : ""}`;
    case "icon":
      return `[${p.n}] icon: lucide ${p.name} on ${named(p.component, p.el)}${note ? `; note: ${note}` : ""}`;
    case "pick":
    case "comment":
      return null;
  }
}

function formatPin(p: PinInfo): string[] {
  const line = oneLine(p);
  if (line) return [line];
  const c = p.component;
  const who = c.chain.length ? c.chain.join(" ← ") : p.el.tag;
  const lines = [`[${p.n}] ${p.kind} · ${who}`];
  const w = c.where;
  if (w.kind === "found") {
    lines.push(`   file: ${formatSource(w.source)}`);
    if (w.usedAt) lines.push(`   used at: ${formatSource(w.usedAt)}`);
  } else if (w.kind === "unknown") {
    lines.push(`   file: unknown (${w.why})`);
  }
  const text = p.el.text ? ` "${clip(p.el.text, TEXT_MAX)}"` : "";
  lines.push(`   el: ${p.el.selector}${text} · ${p.el.size.w}×${p.el.size.h}`);
  if (w.kind !== "found" && p.el.className) lines.push(`   class: "${clip(p.el.className, CLASS_MAX)}"`);
  // A comment is about its note; the look is a pick's business.
  if (p.el.style && p.kind === "pick") lines.push(`   style: ${p.el.style}`);
  if (p.changes.length) {
    lines.push(`   changed: ${p.changes[0]}`);
    for (const change of p.changes.slice(1)) lines.push(`            ${change}`);
  }
  if (p.note.trim()) lines.push(`   note: ${p.note.trim()}`);
  return lines;
}

/** What the agent is told when a crop is not wholly in the picture. */
const SHOWN: Record<CropShown, string> = {
  whole: "",
  part: " (larger than the screen: the picture shows its top left part)",
  gone: " (removed from the page while copying, not in the picture)",
  unseen: " (on the page but could not be scrolled into view, not in the picture)",
};

/** "crop A · ProfileHeader ← ProfilePage · src/…/Header.tsx:42 · 320×180", or "crop B · frame 400×300". */
export function formatCrop(c: CropInfo): string {
  const size = `${c.size.w}×${c.size.h}`;
  const off = SHOWN[c.shown];
  const info = c.component;
  if (!info) return `crop ${c.label} · frame ${size}${off}`;
  const who = info.chain.length ? `${info.chain.join(" ← ")} · ` : "";
  const file = info.where.kind === "found" ? `${formatSource(info.where.source)} · ` : "";
  return `crop ${c.label} · ${who}${file}${size}${off}`;
}

function headLine(b: Bundle): string {
  const components = [...b.pins.map((p) => p.component), ...b.crops.flatMap((c) => (c.component ? [c.component] : []))];
  const frameworks = [...new Set(components.map((c) => c.framework))].filter((f) => f !== "none");
  return [`Pointer · ${b.url} · viewport ${b.viewport.w}×${b.viewport.h}`, ...frameworks].join(" · ");
}

const fileOnly = (s: Source): string => formatSource({ ...s, file: s.file.split("/").pop() ?? s.file });

/**
 * A pin in the compact form: who (with the words it shows, so the agent knows which of many
 * buttons was meant even without a picture) and where on one line, then its changes and note.
 */
function stripPin(p: PinInfo): string[] {
  const line = oneLine(p);
  if (line) return [line];
  const w = p.component.where;
  const who = p.component.chain[0] ?? p.el.tag;
  const text = p.el.text ? ` "${clip(p.el.text, 30)}"` : "";
  const where =
    w.kind === "found"
      ? `${formatSource(w.source)}${w.usedAt ? ` (in ${fileOnly(w.usedAt)})` : ""}`
      : p.el.selector;
  const lines = [`[${p.n}] ${p.kind} · ${who}${text} · ${where}`];
  if (p.changes.length) lines.push(`   changed: ${p.changes.join("; ")}`);
  if (p.note.trim()) lines.push(`   note: ${p.note.trim()}`);
  return lines;
}

/**
 * The paste is a task, not just data: one line that tells any agent what the lines are and what
 * to do with them (Edvard, 2026-11-18: "how to make it easy for any agents to understand so they
 * dont get confused"). Only when something is marked.
 */
export function task(b: Bundle, onPicture: boolean): string | null {
  const numbered = b.pins.length + b.shapeNotes.length;
  if (!numbered && !b.crops.length) return null;
  // Only frames, no pins: the parts of the screen and what is drawn on them are the request.
  if (!numbered) {
    const where = b.crops.some((c) => c.component?.where.kind === "found") ? " (a crop's file:line, when given, is where it is written)" : "";
    return `Task: the user framed these parts of the page (crop A, B…) and marked them up on the picture${where}. Read each crop and what is drawn or written on it, make that change in the code, then answer per crop what you did.`;
  }
  const numbers = onPicture ? " (its number is on the picture)" : "";
  // A page without a dev build gives no files: then the element is found by what it shows.
  const components = [...b.pins.map((p) => p.component), ...b.crops.flatMap((c) => (c.component ? [c.component] : []))];
  const find = components.some((c) => c.where.kind === "found")
    ? "open the file at that line ((in X) = where that component is used)"
    : "find the element in the code by its quoted text, selector and class";
  const ideas = b.pins.some((p) => p.kind === "idea") ? ` ${IDEA_ASK}` : "";
  return `Task: the user marked these elements on this page. For each [n]${numbers}: ${find}, do what its note says, and turn "changed" (the user's live CSS edits) into code. Then answer per [n] what you did.${ideas}`;
}

/**
 * The compact form: what an agent needs to act (where, what changed, what the user said),
 * nothing it can read in the file itself. Printed under the picture, or copied alone as the
 * bar's "Text" output. The full form (formatBundle, formatBeside) keeps every detail.
 */
export function formatStrip(b: Bundle, onPicture: boolean): string {
  const lines = [headLine(b)];
  const how = task(b, onPicture);
  if (how) lines.push(how);
  lines.push(...b.crops.map(formatCrop));
  // Without the picture, shapes mean nothing; words typed on the page still do.
  const shown = onPicture ? b.drawings : { arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: b.drawings.texts, pasted: 0 };
  const drawn = formatDrawings(shown);
  if (drawn) lines.push(drawn);
  for (const pin of b.pins) lines.push(...stripPin(pin));
  lines.push(...b.shapeNotes.map(shapeNoteLine));
  return lines.join("\n");
}

/** "[5] box: make this one card": a note typed on a box or an ellipse, one line. */
export const shapeNoteLine = (s: ShapeNote) => `[${s.n}] ${s.kind}: ${s.note.replace(/\s*\n\s*/g, "; ")}`;

/** The full form, with the task. */
export const formatBundle = (b: Bundle): string => fullForm(b, task(b, b.image !== null));

/** The full form beside a picture that already prints the task (Picture with text on it): the
 *  task is said once per copy, on the picture. */
export const formatBeside = (b: Bundle): string => fullForm(b, null);

function fullForm(b: Bundle, how: string | null): string {
  const lines = [headLine(b)];
  if (how) lines.push(how);
  if (b.image) {
    lines.push(
      `image: ${b.image.w}×${b.image.h} (≈${imageTokens(b.image)} tokens), numbers on it match [n] below`,
    );
  }
  for (const crop of b.crops) lines.push(formatCrop(crop));
  const drawn = formatDrawings(b.drawings);
  if (drawn) lines.push(drawn);
  for (const pin of b.pins) lines.push(...formatPin(pin));
  lines.push(...b.shapeNotes.map(shapeNoteLine));
  return lines.join("\n");
}
