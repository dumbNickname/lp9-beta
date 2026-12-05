import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(resolve(process.cwd(), "src/styles", f), "utf8");

function classes(css: string): Set<string> {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{[^{}]*\}/g, "{}");
  return new Set([...bare.matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1]!));
}

describe("stylesheet scopes", () => {
  // Regression: the landing's .world rule (padding, tint, big h3) leaked
  // into the app's .world tabs and squeezed wish cards on phones.
  it("site.css and global.css share only intended classes", () => {
    const site = classes(read("site.css"));
    const shared = [...classes(read("global.css"))].filter((c) => site.has(c)).sort();
    expect(shared).toEqual(["heart-icon", "theme-toggle"]);
  });
});
