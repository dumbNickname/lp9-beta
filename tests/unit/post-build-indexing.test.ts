import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const META = '<meta name="robots" content="noindex, nofollow">';
const page = `<html><head>${META}</head><body></body></html>`;

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "pb-"));
  for (const sub of ["", "app", "privacy", "terms"]) {
    mkdirSync(join(dir, sub), { recursive: true });
    writeFileSync(join(dir, sub, "index.html"), page);
  }
  return dir;
}

function run(dir: string, env: Record<string, string> = {}) {
  const base = { ...process.env };
  delete base.INDEX_SITE_URL;
  delete base.VITE_APP_NAME;
  execFileSync("bash", ["scripts/post-build.sh", dir], { env: { ...base, ...env }, stdio: "pipe" });
}

const read = (dir: string, f: string) => readFileSync(join(dir, f), "utf8");

describe("post-build indexing (D-57.8)", () => {
  it("blocks everything by default, no sitemap", () => {
    const dir = fixture();
    run(dir);
    expect(read(dir, "robots.txt")).toBe("User-agent: *\nDisallow: /\n");
    expect(existsSync(join(dir, "sitemap.xml"))).toBe(false);
    expect(read(dir, "index.html")).toContain(META);
  });

  it("with INDEX_SITE_URL opens public pages, keeps /app out", () => {
    const dir = fixture();
    run(dir, { INDEX_SITE_URL: "https://endeary.com/" });
    const robots = read(dir, "robots.txt");
    expect(robots).toContain("Disallow: /app\n");
    expect(robots).not.toMatch(/Disallow: \/\n/);
    expect(robots).toContain("Sitemap: https://endeary.com/sitemap.xml");
    const map = read(dir, "sitemap.xml");
    for (const loc of ["/", "/privacy", "/terms"]) {
      expect(map).toContain(`<loc>https://endeary.com${loc}</loc>`);
    }
    expect(map).not.toContain("/app");
    for (const f of ["index.html", "privacy/index.html", "terms/index.html"]) {
      expect(read(dir, f)).not.toContain("robots");
    }
    expect(read(dir, "app/index.html")).toContain(META);
    expect(read(dir, "404.html")).toContain(META);
  });
});
