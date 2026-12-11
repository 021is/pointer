// Which one of several alike: "2nd of 3 in "Upcoming events"", so an agent changes the row the
// user meant, not the first one its search finds (S71 item 4).
// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { findLine } from "../src/bundle/find";
import { alikeOnPage, ordinal, whichOf } from "../src/pick/which";

const rows = `<section><h2>Upcoming events</h2>
  <div class="row"><span>Salsa night</span><button class="btn">Join event</button></div>
  <div class="row"><span>Bachata basics</span><button class="btn">Join event</button></div>
  <div class="row"><span>Kizomba social</span><button class="btn">Join event</button></div>
</section>`;

describe("which one of several alike", () => {
  it("a button in the 2nd of three alike rows", () => {
    document.body.innerHTML = rows;
    const second = document.querySelectorAll("button")[1] as Element;
    expect(whichOf(second)).toBe('2nd of 3 in "Upcoming events"');
  });

  it("a button in the 3rd of three cards, the list's heading named", () => {
    document.body.innerHTML = `<section><h2>This week</h2><div class="grid">
      <article class="card"><h3>A</h3><div class="foot"><button>Get tickets</button></div></article>
      <article class="card"><h3>B</h3><div class="foot"><button>Get tickets</button></div></article>
      <article class="card"><h3>C</h3><div class="foot"><button>Get tickets</button></div></article>
    </div></section>`;
    expect(whichOf(document.querySelectorAll("button")[2] as Element)).toBe('3rd of 3 in "This week"');
  });

  it("one of a kind: nothing to tell apart", () => {
    document.body.innerHTML = "<main><h1>Hi</h1><p>Only <a href='/x'>one link</a></p></main>";
    expect(whichOf(document.querySelector("a") as Element)).toBeUndefined();
  });

  it("the find line says it once: the list's title is not repeated as its part", () => {
    const line = findLine(
      { framework: "none", chain: [], where: { kind: "silent" } },
      { selector: "div:nth-of-type(2) button", tag: "button", size: { w: 1, h: 1 }, role: "button", name: "Join event", container: '"Upcoming events"', which: '2nd of 3 in "Upcoming events"' },
    );
    expect(line).toBe('   find: button "Join event" · 2nd of 3 in "Upcoming events" · css div:nth-of-type(2) button');
  });

  it("reach: how many alike the page shows, said once when the list already says it", () => {
    document.body.innerHTML = `<header><button class="btn">Join event</button></header>${rows}<footer><button class="btn">Join event</button></footer>`;
    const second = document.querySelectorAll("section button")[1] as Element;
    expect(alikeOnPage(second)).toBe(5);
    expect(alikeOnPage(document.querySelector("h2") as Element)).toBeUndefined();
    const el = { selector: "b", tag: "button", size: { w: 1, h: 1 }, role: "button", name: "Join event" };
    const none = { framework: "none" as const, chain: [], where: { kind: "silent" as const } };
    expect(findLine(none, { ...el, which: '2nd of 3 in "Upcoming events"', alike: 5 })).toBe(
      '   find: button "Join event" · 2nd of 3 in "Upcoming events" · 5 alike on this page · css b',
    );
    expect(findLine(none, { ...el, which: '2nd of 3 in "Upcoming events"', alike: 3 })).toBe('   find: button "Join event" · 2nd of 3 in "Upcoming events" · css b');
  });

  it("ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "103rd"]);
  });
});
