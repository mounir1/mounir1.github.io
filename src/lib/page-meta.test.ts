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
