// What crosses a boundary: the URL that leaves for a chat, the server's source map coming in.
import { describe, expect, it } from "vitest";
import { safeUrl } from "../src/bundle/format";
import { byteHex } from "../src/bundle/color";
import { readMap, sourceAgainst } from "../src/source/sourcemap";
import { cleanSourcePath } from "../src/source/stack";

describe("sourceAgainst: a map's relative source resolved like the spec says", () => {
  it("puts Vite's file-relative source back in its folder", () => {
    const src = sourceAgainst("EventCard.jsx", "http://localhost:5173/src/EventCard.jsx?t=1");
    expect(cleanSourcePath(src)).toBe("src/EventCard.jsx");
  });

  it("keeps sources with a scheme, an absolute path or a bundler marker", () => {
    expect(sourceAgainst("webpack://_N_E/./src/a.tsx", "http://x/a.js")).toBe("webpack://_N_E/./src/a.tsx");
    expect(sourceAgainst("/abs/src/a.tsx", "http://x/a.js")).toBe("/abs/src/a.tsx");
    expect(sourceAgainst("[project]/src/a.tsx", "http://x/_next/a.js")).toBe("[project]/src/a.tsx");
    expect(sourceAgainst("a.tsx", "/not/a/url.js")).toBe("a.tsx");
  });
});
import { appFrames, isDependency } from "../src/source/stack";

describe("safeUrl", () => {
  it("keeps the query and the hash: the page a paste names is the page he saw (S59, 2026-12-10)", () => {
    expect(safeUrl("https://airport.021.is/?focus=TF554-web-frontend")).toBe("https://airport.021.is/?focus=TF554-web-frontend");
    expect(safeUrl("http://localhost:3300/events/42?tab=people&page=2#list")).toBe("http://localhost:3300/events/42?tab=people&page=2#list");
    expect(safeUrl("http://localhost:3300/")).toBe("http://localhost:3300/");
  });

  it("hides the value of a parameter named like a secret, in the query and in a hash of parameters", () => {
    expect(safeUrl("https://app.example.com/events/42?token=abc&x=1#access_token=zz&page=s")).toBe(
      "https://app.example.com/events/42?token=…&x=1#access_token=…&page=s",
    );
    expect(safeUrl("https://a.example/cb?code=123&API_KEY=k&client_secret=c&sig=z&password=p&id=7")).toBe(
      "https://a.example/cb?code=…&API_KEY=…&client_secret=…&sig=…&password=…&id=7",
    );
  });

  // One case per word, each a part of a longer name and in another case: split at _ - . and camelCase.
  it.each([
    ["token", "refresh_Token"],
    ["secret", "clientSECRET"],
    ["key", "apiKey"],
    ["code", "auth.code"],
    ["otp", "OTP_value"],
    ["ticket", "login_ticket"],
    ["magic", "magicLink"],
    ["reset", "Reset-id"],
    ["sig", "x-sig"],
    ["auth", "x_auth"],
    ["session", "SessionId"],
    ["pass", "user-pass"],
    ["jwt", "id_jwt"],
    ["nonce", "Nonce"],
    ["state", "relayState"],
  ])("hides a value whose name has the part %s (%s)", (_word, name) => {
    expect(safeUrl(`https://a.example/p?${name}=v1&q=v2`)).toBe(`https://a.example/p?${name}=…&q=v2`);
  });

  it("hides the usual credential names: auth_token, api_key, sessionId, APIKey, password", () => {
    expect(safeUrl("https://a.example/p?auth_token=a&api_key=b&sessionId=c&APIKey=d&password=e&n=1")).toBe(
      "https://a.example/p?auth_token=…&api_key=…&sessionId=…&APIKey=…&password=…&n=1",
    );
  });

  it("shows a name that only contains a secret word's letters: author, keyword", () => {
    expect(safeUrl("https://a.example/list?author=ann&keyword=x&sort=sig")).toBe("https://a.example/list?author=ann&keyword=x&sort=sig");
  });

  it("drops a username and password written in the address", () => {
    expect(safeUrl("https://me:pw@app.example.com/x?y=1")).toBe("https://app.example.com/x?y=1");
  });
});

describe("byteHex", () => {
  it("is always two digits, clamped", () => {
    expect(byteHex(300)).toBe("ff");
    expect(byteHex(-4)).toBe("00");
    expect(byteHex(127.5)).toBe("80");
  });
});

describe("readMap: a source map is checked where it enters", () => {
  it("accepts a plain map and an index map", () => {
    expect(readMap({ version: 3, sources: ["a.ts", null], mappings: "AAAA" })).toEqual({
      version: 3,
      sources: ["a.ts", ""],
      mappings: "AAAA",
      sourceRoot: undefined,
    });
    const indexed = readMap({
      version: 3,
      sections: [{ offset: { line: 0, column: 0 }, map: { version: 3, sources: [], mappings: "" } }],
    });
    expect(typeof indexed).toBe("object");
  });

  it.each([
    [null, "not an object"],
    [{ version: 2 }, "version 2, not 3"],
    [{ version: 3, sources: "a.ts", mappings: "" }, "sources is not a list of strings"],
    [{ version: 3, sources: [], mappings: 7 }, "mappings is not a string"],
    [{ version: 3, sections: [{ offset: {}, map: {} }] }, "section 0 has no numeric offset"],
    [
      { version: 3, sections: [{ offset: { line: 0, column: 0 }, map: { version: 3, sources: [] } }] },
      "section 0: mappings is not a string",
    ],
  ])("says why %j is not a map", (input, why) => {
    expect(readMap(input)).toBe(why);
  });
});

describe("one rule for what is a dependency", () => {
  it("holds for chunk URLs and source paths alike", () => {
    expect(isDependency("http://x/_next/static/chunks/node_modules_react-dom_cjs_1.js")).toBe(true);
    expect(isDependency("node_modules/next/dist/client/link.js")).toBe(true);
    expect(isDependency("react-dom/cjs/react-dom.development.js")).toBe(true);
    expect(isDependency("src/feature/site/home/ui/HomePage.tsx")).toBe(false);
    expect(isDependency("http://x/_next/static/chunks/src_feature_home_1f._.js")).toBe(false);
  });

  it("is what appFrames drops", () => {
    const frame = (url: string) => ({ fn: "X", url, line: 1, column: 1 });
    expect(appFrames([frame("http://x/node_modules/a.js"), frame("http://x/app.js")]).map((f) => f.url)).toEqual([
      "http://x/app.js",
    ]);
  });
});
