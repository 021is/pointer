// The extension's side of the probe: asks the page's world about one element and waits for the
// answer, at most a few seconds. Only an answer that named a file of the element's own is kept
// (see `worthKeeping`); anything else is the page as it was at that moment, and is asked again.

import { type ComponentInfo, fromThePayload, unknown } from "../bundle/types";
import { ANSWER, ASK, type Answer, PROBE_ATTR, readMessage } from "./protocol";

const TIMEOUT_MS = 4000;

const cache = new WeakMap<Element, Promise<ComponentInfo>>();
let next = 0;

function ask(el: Element): Promise<ComponentInfo> {
  const id = `p${++next}`;
  el.setAttribute(PROBE_ATTR, id);
  return new Promise<ComponentInfo>((resolve) => {
    const done = (info: ComponentInfo) => {
      window.removeEventListener(ANSWER, onAnswer);
      clearTimeout(timer);
      if (el.getAttribute(PROBE_ATTR) === id) el.removeAttribute(PROBE_ATTR);
      resolve(info);
    };
    const onAnswer = (event: Event) => {
      const reply = readMessage<Answer>(event);
      if (reply instanceof Error) done(unknown(`unreadable answer from the page: ${reply.message}`));
      else if (reply?.id === id) done(reply.info);
    };
    const timer = setTimeout(() => done(unknown("the page did not answer in time")), TIMEOUT_MS);
    window.addEventListener(ANSWER, onAnswer);
    window.dispatchEvent(new CustomEvent(ASK, { detail: JSON.stringify({ id }) }));
  });
}

/**
 * An answer worth keeping is one that named a file of this element's own. Silence, a reason, a
 * timeout: those are the page as it was at that moment, not the truth about the element — a page
 * asked while React was still hydrating said nothing for every element, and keeping that answer is
 * what left one row naming its file beside markup naming nothing (S129, the owner's screen of
 * 2026-12-18). Asked again, it answers; one ask costs a millisecond on a page whose maps are
 * already read.
 *
 * The route's page file read from the payload is not kept either, and that one matters more: it
 * names a file, so it looks settled, but an element of the layout asked inside the hydration window
 * would wear the page's file for the life of the page. A wrong answer kept is worse than a silent
 * one. Asked again once it has hydrated, it gets its own segment.
 */
const worthKeeping = (info: ComponentInfo) => info.where.kind === "found" && !fromThePayload(info.where);

export function componentOf(el: Element): Promise<ComponentInfo> {
  const asked = cache.get(el);
  if (asked) return asked;
  // Kept while it is in flight, so two asks for one element share it, and dropped on the way out
  // when the answer was not an answer.
  const asking = ask(el).then((info) => {
    if (!worthKeeping(info)) cache.delete(el);
    return info;
  });
  cache.set(el, asking);
  return asking;
}
