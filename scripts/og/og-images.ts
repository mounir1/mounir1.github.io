/**
 * Build step: one 1200×630 JPEG share card per static page, written to
 * dist/og/ from vite.config.ts's closeBundle. The pages point at these files
 * through ogCardPath() (scripts/seo), so a card that cannot be rendered fails
 * the build instead of shipping a broken og:image.
 *
 * Adding a page: push a CardSpec (path from ogCardPath("page", "<slug>")) to
 * the list cardSpecs() returns, and pass the same path as `card` to
 * rewriteSubpageHead().
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { initialProjects } from "../../src/data/initial-projects";
import { projectSlug } from "../../src/lib/project-slug";
import type { BuildPost } from "../seo/blog-pages";
import { OG_HEIGHT, OG_WIDTH, ogCardPath, renderCardSvg, type CardContent } from "./og-card";

const SITE_NAME = "Mounir Abderrahmani";
const HOST = "mounir1.github.io";
export const OG_MAX_BYTES = 120 * 1024;

export interface CardSpec extends Omit<CardContent, "logo" | "siteName"> {
  /** Site path from ogCardPath(), e.g. /og/nava-pms.jpg. */
  path: string;
  /** Site path of a logo in public/ (read from the built output). */
  logo?: string;
}

/** Cards for the home page, every visible project and every published post. */
export function cardSpecs(posts: BuildPost[] = []): CardSpec[] {
  const home: CardSpec = {
    path: ogCardPath("home"),
    label: "Portfolio · Algiers, remote",
    title: "Senior Full-Stack Developer & Software Architect",
    kicker: "Hotel ERP/PMS · Magento 2 · Enterprise integrations",
    footer: HOST,
  };
  const projects = initialProjects
    .filter((p) => !p.disabled)
    .map((p): CardSpec => {
      const slug = projectSlug(p.title);
      return {
        path: ogCardPath("project", slug),
        label: p.category ? `Project · ${p.category}` : "Project",
        title: p.title,
        kicker: (p.technologies ?? []).slice(0, 5).join(" · "),
        footer: `${HOST}/projects/${slug}`,
        logo: p.logo || undefined,
      };
    });
  const writing = posts.map(
    (p): CardSpec => ({
      path: ogCardPath("post", p.slug),
      label: p.publishedAt
        ? `Writing · ${new Date(p.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
        : "Writing",
      title: p.title,
      kicker: p.tags.length ? p.tags.slice(0, 5).map((t) => `#${t}`).join("  ") : p.excerpt,
      footer: `${HOST}/blog/${p.slug}`,
    }),
  );
  const index: CardSpec = {
    path: ogCardPath("page", "projects"),
    label: `Portfolio · ${projects.length} projects`,
    title: "Selected projects — hospitality, e-commerce and integrations",
    kicker: "Hotel PMS · Magento 2 · React · TypeScript · Node.js",
    footer: `${HOST}/projects`,
  };
  return [home, index, ...projects, ...writing];
}

const LOGO_BOX = { width: 240, height: 88 };

async function logoDataUri(file: string): Promise<CardContent["logo"]> {
  const input = readFileSync(file);
  const { data, info } = await sharp(input, { density: file.endsWith(".svg") ? 400 : 72 })
    .resize({ ...LOGO_BOX, fit: "inside", withoutEnlargement: !file.endsWith(".svg") })
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });
  return { href: `data:image/png;base64,${data.toString("base64")}`, width: info.width, height: info.height };
}

/** Rasterises an SVG card to JPEG, lowering quality only if it would exceed OG_MAX_BYTES. */
export async function encodeCard(svg: string): Promise<Buffer> {
  let out = Buffer.alloc(0);
  for (const quality of [84, 76, 68, 60]) {
    out = await sharp(Buffer.from(svg))
      .flatten({ background: "#0a0f1d" })
      .jpeg({ quality, mozjpeg: true, chromaSubsampling: "4:2:0" })
      .toBuffer();
    if (out.length <= OG_MAX_BYTES) return out;
  }
  throw new Error(`og card is ${out.length} bytes even at the lowest quality`);
}

/**
 * Writes every card under outDir. Logos are read from outDir too (public/ is
 * already copied there when closeBundle runs); a missing logo just drops the
 * tile. Returns the files written and the time taken.
 */
export async function writeOgCards(outDir: string, specs: CardSpec[]): Promise<{ files: string[]; ms: number }> {
  const started = performance.now();
  const seen = new Set<string>();
  for (const s of specs) {
    if (seen.has(s.path)) throw new Error(`og card path used twice: ${s.path}`);
    seen.add(s.path);
  }
  const logos = new Map<string, Promise<CardContent["logo"]>>();
  const logoFor = (src?: string) => {
    if (!src || !src.startsWith("/")) return Promise.resolve(undefined);
    if (!logos.has(src)) logos.set(src, logoDataUri(path.join(outDir, src)).catch(() => undefined));
    return logos.get(src)!;
  };
  const files = await Promise.all(
    specs.map(async (s) => {
      const { path: sitePath, logo, ...content } = s;
      const svg = renderCardSvg({ ...content, siteName: SITE_NAME, logo: await logoFor(logo) });
      const file = path.join(outDir, sitePath);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, await encodeCard(svg));
      return file;
    }),
  );
  return { files, ms: Math.round(performance.now() - started) };
}

export { OG_HEIGHT, OG_WIDTH };
