import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOME_META, setPageMeta } from "@/lib/page-meta";

const html = readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
const decode = (s: string) => s.replace(/&amp;/g, "&");

describe("page meta", () => {
  it("HOME_META matches index.html", () => {
    expect(decode(html.match(/<title>([^<]*)<\/title>/)![1])).toBe(HOME_META.title);
    expect(decode(html.match(/<meta name="description" content="([^"]*)">/)![1])).toBe(HOME_META.description);
  });

  it("sets title, description and canonical", () => {
    document.head.innerHTML = '<meta name="description" content="x"><link rel="canonical" href="y">';
    setPageMeta({ title: "T", description: "D", path: "/projects/a/" });
    expect(document.title).toBe("T");
    expect(document.head.querySelector('meta[name="description"]')!.getAttribute("content")).toBe("D");
    expect(document.head.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://mounir1.github.io/projects/a/");
  });
});

describe("setNoindex", () => {
  it("rewrites the existing robots tag and restores it", async () => {
    const { setNoindex } = await import("./page-meta");
    document.head.innerHTML = '<meta name="robots" content="index, follow">';
    const restore = setNoindex();
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
    restore();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("index, follow");
  });

  it("adds a tag when the page has none and removes it again", async () => {
    const { setNoindex } = await import("./page-meta");
    document.head.innerHTML = "";
    const restore = setNoindex();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
    restore();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});

describe("pageTitle", () => {
  it("adds the name when it fits, else keeps the descriptive title, else the short one", async () => {
    const { pageTitle, MAX_TITLE } = await import("./page-meta");
    expect(pageTitle("QuickKeep")).toBe("QuickKeep — Mounir Abderrahmani");
    expect(pageTitle("HoTech Cross-App E2E Suite — Playwright Regression Harness")).toBe("HoTech Cross-App E2E Suite — Playwright Regression Harness");
    expect(pageTitle("Nava PMS — Hospitality Property Management Front-End For Hotels Everywhere")).toBe("Nava PMS — Mounir Abderrahmani");
    const long = pageTitle("A very long single title without any separator that goes on and on and on");
    expect(long.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(long.endsWith("…")).toBe(true);
    expect(HOME_META.title.length).toBeLessThanOrEqual(MAX_TITLE);
  });
});

describe("metaDescription", () => {
  it("keeps 120–155 characters: cuts long text at a word, pads short text", async () => {
    const { metaDescription } = await import("./page-meta");
    const long = metaDescription("word ".repeat(60));
    expect(long.length).toBeLessThanOrEqual(155);
    expect(long).toMatch(/word…$/);
    const short = metaDescription("A small offline-first PWA for keeping notes, tasks and bookmarks in one place, synced across devices");
    expect(short.length).toBeGreaterThanOrEqual(120);
    expect(short.length).toBeLessThanOrEqual(155);
    expect(short).toContain("devices. By Mounir Abderrahmani");
    expect(metaDescription("")).toMatch(/^By Mounir Abderrahmani/);
    expect(HOME_META.description.length).toBeGreaterThanOrEqual(120);
  });
});
