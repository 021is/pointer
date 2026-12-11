// @vitest-environment happy-dom
// Where a React 19 element's component is used, read from the dev build's stacks. A frame in a
// plain TypeScript file (a helper, or a map pointing elsewhere) once sent agents to the wrong
// file: "ToneBadge in stand-in-changes-asked.ts:76". JSX lives in .tsx/.jsx; the render's frame
// is the one to name.
import { describe, expect, it } from "vitest";
import { describeComponent } from "../src/source/frameworks";

const at = (fn: string, file: string, line: number) => `    at ${fn} (http://localhost:3999/${file}:${line}:5)`;
const stack = (...frames: string[]) => ({ stack: ["Error: react-stack-top-frame", ...frames].join("\n") });

function Button() {}
function SideCard() {}

describe("a primitive inside the app's card, in a dev build", () => {
  it("the card's .tsx line is where it is used, never a .ts helper on the stack", async () => {
    const card = { name: "SideCard", type: SideCard, _debugStack: stack(at("Page", "src/app/page.tsx", 12)) };
    const button = { type: Button, _debugOwner: card, _debugStack: stack(at("toneOf", "src/feature/stand-in.ts", 76), at("SideCard", "src/feature/SideCard.tsx", 93)) };
    const host = { type: "button", _debugOwner: button, return: button, _debugStack: stack(at("Button", "src/components/ui/button.tsx", 70)) };
    const el = document.createElement("button");
    Object.assign(el, { __reactFiber$test: host });
    const info = await describeComponent(el);
    expect(info.chain).toEqual(["Button", "SideCard"]);
    expect(info.where).toEqual({
      kind: "found",
      source: { file: "src/components/ui/button.tsx", line: 70 },
      usedAt: { file: "src/feature/SideCard.tsx", line: 93 },
    });
  });
});
