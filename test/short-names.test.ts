// @vitest-environment happy-dom
// An element is named by its shortest stable handle: a test id, its id, then the shortest
// selector that finds it and only it, never a long chain of utility classes. The page here is the
// shape of a real list built with utility classes (six rows, each a button with two lines).
import { beforeEach, describe, expect, it } from "vitest";
import { NAME_MAX, selectorOf } from "../src/pick/describe";

const row = (n: number) => `
  <li class="animate-in fade-in slide-in-from-bottom-1">
    <button class="inline-flex transition-all items-center w-full">
      <span class="flex min-w-0 flex-col gap-1">
        <span class="line-clamp-2 text-sm font-medium">Step ${n}</span>
        <span class="line-clamp-2 text-sm text-muted">Detail ${n}</span>
      </span>
      <button class="inline-flex shrink-0 rounded"><span class="flex min-w-0">Edit</span></button>
    </button>
  </li>`;

beforeEach(() => {
  document.body.innerHTML = `
    <div class="min-h-screen bg-background"><main class="mx-auto max-w-3xl px-4">
      <section class="flex flex-col gap-4"><ol class="divide-y rounded-xl border">${[1, 2, 3, 4, 5, 6].map(row).join("")}</ol></section>
    </main></div>
    <form id="sign-in"><label>Email <input name="email"></label><button data-testid="send">Send</button></form>`;
});

describe("short element names", () => {
  it(`every element of the page is named in at most ${NAME_MAX} characters, and the name finds it alone`, () => {
    for (const el of document.body.querySelectorAll("*")) {
      const name = selectorOf(el);
      expect(name.length, name).toBeLessThanOrEqual(NAME_MAX);
      expect([...document.querySelectorAll(name)], name).toEqual([el]);
    }
  });

  it("a test id, then an id, comes first", () => {
    expect(selectorOf(document.querySelector("button[data-testid]") as Element)).toBe('[data-testid="send"]');
    expect(selectorOf(document.getElementById("sign-in") as Element)).toBe("#sign-in");
  });

  it("the second line of the fourth row: its row and its place, not the classes between", () => {
    const el = document.querySelectorAll("li")[3]?.querySelectorAll(".line-clamp-2")[1] as Element;
    const name = selectorOf(el);
    expect(name).not.toContain(">");
    expect(name.split(".").length).toBeLessThanOrEqual(3);
  });
});
