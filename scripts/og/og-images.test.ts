// @vitest-environment node
import { copyFileSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import { initialProjects } from "../../src/data/initial-projects";
import { escapeXml, measureText, OG_FONT } from "./og-card";
import { cardSpecs, encodeCard, OG_MAX_BYTES, writeOgCards } from "./og-images";

const publicDir = path.resolve(import.meta.dirname, "..", "..", "public");
const out = mkdtempSync(path.join(tmpdir(), "og-cards-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

const post = {
  title: 'A <long> & "quoted" post title that keeps going well past what fits on three lines of a share card, really',
  slug: "long-post",
  excerpt: "e",
  content: "",
  tags: ["magento", "php"],
  publishedAt: Date.UTC(2026, 11, 1),
  updatedAt: 0,
};

describe("width model", () => {
  // The font the machine actually renders with (Segoe UI here, DejaVu Sans on
  // CI) must never be wider than the model, or wrapped text would overflow.
  it("is at least as wide as the rendered text", async () => {
    const samples = [...initialProjects.map((p) => p.title), "WWWWMMMM mmmmwwww", "0123456789 + = # ? & @ %", "façade naïve Ünïcödé", "il.,:;!'| ()[]/-"];
    for (const s of samples) {
      const { info } = await sharp({
        text: { text: `<span font_family="${OG_FONT}" font_weight="bold" size="${100 * 1024}">${escapeXml(s)}</span>`, dpi: 72 },
      })
        .png()
        .toBuffer({ resolveWithObject: true });
      expect(info.width, s).toBeLessThanOrEqual(measureText(s, 100));
    }
  });
});

describe("writeOgCards", () => {
  it("writes a 1200×630 JPEG under the size budget for every page", async () => {
    for (const f of readdirSync(publicDir)) if (/\.(svg|webp)$/.test(f)) copyFileSync(path.join(publicDir, f), path.join(out, f));
    const specs = cardSpecs([post]);
    expect(specs[0].path).toBe("/og/home.jpg");
    expect(specs.filter((s) => s.path.startsWith("/og/blog/"))).toHaveLength(1);
    expect(specs.map((s) => s.path)).toContain("/og/projects.jpg");
    expect(specs.length).toBe(initialProjects.filter((p) => !p.disabled).length + 3); // home, /projects/, one post
    const { files, ms } = await writeOgCards(out, specs);
    expect(files).toHaveLength(specs.length);
    expect(ms).toBeLessThan(10_000);
    for (const f of files) {
      const meta = await sharp(f).metadata();
      expect([meta.format, meta.width, meta.height], f).toEqual(["jpeg", 1200, 630]);
      expect(statSync(f).size, f).toBeLessThanOrEqual(OG_MAX_BYTES);
    }
    expect(statSync(path.join(out, "og", "blog", "long-post.jpg")).isFile()).toBe(true);
  }, 60_000);

  it("refuses two cards with one path", async () => {
    const [home] = cardSpecs();
    await expect(writeOgCards(out, [home, home])).rejects.toThrow(/used twice/);
  });

  it("fails on SVG that cannot be rendered instead of writing a broken card", async () => {
    await expect(encodeCard("<svg><text>&</text></svg>")).rejects.toThrow();
  });
});
