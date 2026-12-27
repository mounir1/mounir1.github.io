import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

// Build smoke check: every static page in dist/ names exactly one og:image,
// and that image is a generated 1200×630 card that exists in dist/og/.
const dist = path.resolve("dist");
const SITE = "https://mounir1.github.io";

function pages(): string[] {
  const out = ["index.html"];
  for (const dir of ["projects", "blog"]) {
    const root = path.join(dist, dir);
    if (!existsSync(root)) continue;
    for (const slug of readdirSync(root)) if (existsSync(path.join(root, slug, "index.html"))) out.push(`${dir}/${slug}/index.html`);
  }
  return out;
}

describe("share cards in dist", () => {
  it("gives the home page and every static project and post page its own card", async () => {
    const list = pages();
    expect(list.filter((p) => p.startsWith("projects/")).length).toBeGreaterThan(10);
    const seen = new Set<string>();
    for (const page of list) {
      const html = readFileSync(path.join(dist, page), "utf8");
      const images = [...html.matchAll(/<meta property="og:image" content="([^"]*)">/g)].map((m) => m[1]);
      expect(images, page).toHaveLength(1);
      const [url] = images;
      expect(url, page).toMatch(new RegExp(`^${SITE}/og/[a-z0-9/-]+\\.jpg$`));
      expect(html, page).toContain(`<meta name="twitter:image" content="${url}">`);
      expect(html, page).toContain('<meta name="twitter:card" content="summary_large_image">');
      expect(html, page).toContain('<meta property="og:image:width" content="1200">');
      expect(html, page).toContain('<meta property="og:image:height" content="630">');
      expect(html, page).toContain('<meta property="og:image:type" content="image/jpeg">');
      expect(html, page).toMatch(/<meta property="og:image:alt" content="[^"]+">/);
      expect(seen.has(url), `${page} reuses ${url}`).toBe(false);
      seen.add(url);
      const file = path.join(dist, url.slice(SITE.length));
      const meta = await sharp(file).metadata();
      expect([meta.format, meta.width, meta.height], file).toEqual(["jpeg", 1200, 630]);
      expect(statSync(file).size, file).toBeLessThanOrEqual(120 * 1024);
    }
  });
});
