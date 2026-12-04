import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/styles/global.css"), "utf8");

// [classes/attrs/pseudo-classes, elements] for a simple compound selector.
function specificity(selector: string): [number, number] {
  const classes = (selector.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length;
  const elements = (selector.match(/(^|[\s>+~])[a-z]+/g) ?? []).length;
  return [classes, elements];
}

const beats = (a: [number, number], b: [number, number]) =>
  a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

function selectorsFor(pattern: RegExp): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{/g)) {
    for (const sel of m[1]!.split(",").map((s) => s.trim())) {
      if (pattern.test(sel)) out.push(sel);
    }
  }
  return out;
}

describe("season dots", () => {
  // Regression: `button.season-dot` reset the background and outranked the
  // level classes, so days with hearts never filled in.
  it("level fills outrank the button reset", () => {
    const reset = specificity("button.season-dot");
    const levels = selectorsFor(/season-dot--l[123]$/);
    expect(levels).toHaveLength(3);
    for (const sel of levels) expect(beats(specificity(sel), reset), sel).toBe(true);
  });
});
