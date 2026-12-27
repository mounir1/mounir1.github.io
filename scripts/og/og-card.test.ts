import { describe, expect, it } from "vitest";
import { initialProjects } from "../../src/data/initial-projects";
import {
  escapeXml,
  fitItems,
  fitLine,
  layoutTitle,
  measureText,
  ogCardPath,
  renderCardSvg,
  TITLE_MAX_LINES,
  TITLE_SIZES,
  titleWords,
  wrapWords,
  type Word,
} from "./og-card";

const text = (line: Word[]) => line.map((w) => w.text).join(" ");
const words = (s: string): Word[] => s.split(" ").map((t) => ({ text: t }));

describe("escapeXml", () => {
  it("escapes the five XML specials and drops control characters", () => {
    expect(escapeXml(`A & <b> "q" 'x'`)).toBe("A &amp; &lt;b&gt; &quot;q&quot; &apos;x&apos;");
    expect(escapeXml("a\u0000b\u0007c\nd\t e")).toBe("a b c d e");
    expect(escapeXml("&amp;")).toBe("&amp;amp;");
  });
});

describe("measureText", () => {
  it("scales with size and letter-spacing, and counts code points", () => {
    expect(measureText("", 50)).toBe(0);
    expect(measureText("abc", 100)).toBeCloseTo(measureText("abc", 50) * 2);
    expect(measureText("ab", 10, 3)).toBeCloseTo(measureText("ab", 10) + 6);
    expect(measureText("M", 10)).toBeGreaterThan(measureText("i", 10));
    expect(measureText("😀", 10)).toBe(10);
  });
});

describe("wrapWords", () => {
  it("keeps every line within the width and the line limit", () => {
    const long = words("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen");
    for (const size of [40, 72]) {
      const w = wrapWords(long, size, 500, 3);
      expect(w.lines.length).toBeLessThanOrEqual(3);
      for (const line of w.lines) expect(measureText(text(line), size)).toBeLessThanOrEqual(500);
    }
  });

  it("truncates with an ellipsis only when the text does not fit", () => {
    expect(wrapWords(words("short title"), 72, 1040, 3)).toEqual({ lines: [words("short title")], truncated: false });
    const w = wrapWords(words("alpha beta gamma delta epsilon zeta eta theta"), 72, 400, 2);
    expect(w.truncated).toBe(true);
    expect(w.lines).toHaveLength(2);
    expect(text(w.lines[1])).toMatch(/…$/);
    expect(measureText(text(w.lines[1]), 72)).toBeLessThanOrEqual(400);
  });

  it("breaks a word wider than the line", () => {
    const w = wrapWords(words("Supercalifragilisticexpialidocious"), 72, 300, 3);
    for (const line of w.lines) expect(measureText(text(line), 72)).toBeLessThanOrEqual(300);
    expect(w.lines.flat().map((x) => x.text).join("").replace(/…$/, "")).toMatch(/^Supercali/);
  });
});

describe("glued words", () => {
  it("never starts a line with the title dash", () => {
    for (const p of initialProjects) {
      const t = layoutTitle(p.title);
      for (const line of t.lines.slice(1)) expect(line[0].text, p.title).not.toMatch(/^[—–]$/);
    }
    const glued: Word[] = [{ text: "Alpha" }, { text: "Beta" }, { text: "—", glue: true }, { text: "Gamma" }];
    const w = wrapWords(glued, 72, measureText("Alpha Beta", 72) + 5, 3);
    expect(w.lines.map(text).slice(0, 2)).toEqual(["Alpha", "Beta —"]);
    // A lone first word cannot be carried, so the dash is dropped instead.
    const lone: Word[] = [{ text: "TechnoStationery.com" }, { text: "—", glue: true }, { text: "Store" }];
    expect(wrapWords(lone, 72, measureText("TechnoStationery.com", 72) + 5, 3).lines.map(text)).toEqual(["TechnoStationery.com", "Store"]);
  });
});

describe("fitItems", () => {
  it("drops whole list items instead of cutting one", () => {
    const list = "Node.js · JavaScript · Magento 2 REST API · axios · csv-parse";
    const max = measureText("Node.js · JavaScript · Magento 2 REST API · ax", 28);
    expect(fitItems(list, 28, max)).toBe("Node.js · JavaScript · Magento 2 REST API");
    expect(fitItems(list, 28, 2000)).toBe(list);
    expect(fitItems("Supercalifragilistic", 28, 100)).toMatch(/…$/);
  });
});

describe("fitLine", () => {
  it("returns short text unchanged and cuts long text to the width", () => {
    expect(fitLine("React · Vite", 28, 1040)).toBe("React · Vite");
    const cut = fitLine("React · TypeScript · Vite · Syncfusion Scheduler · MSW · Firebase · Playwright", 28, 600);
    expect(cut).toMatch(/[^\s·]…$/);
    expect(measureText(cut, 28)).toBeLessThanOrEqual(600);
  });
});

describe("layoutTitle", () => {
  it("splits the name from the subtitle at the dash", () => {
    const w = titleWords("Nava PMS — Hospitality Front-End");
    expect(w.filter((x) => !x.muted).map((x) => x.text)).toEqual(["Nava", "PMS"]);
    expect(w.filter((x) => x.muted).map((x) => x.text)).toEqual(["—", "Hospitality", "Front-End"]);
    expect(titleWords("No dash here").every((x) => !x.muted)).toBe(true);
  });

  it("fits every seed project title in three lines without truncation", () => {
    for (const p of initialProjects.filter((x) => !x.disabled)) {
      const t = layoutTitle(p.title);
      expect(t.truncated, p.title).toBe(false);
      expect(t.lines.length).toBeLessThanOrEqual(TITLE_MAX_LINES);
      for (const line of t.lines) expect(measureText(text(line), t.size), p.title).toBeLessThanOrEqual(1040);
    }
  });

  it("shrinks, then truncates, a very long title", () => {
    const t = layoutTitle("A really quite long blog post title about Magento declarative schema, indexers, cron, Varnish and the full-page cache in production ".repeat(2));
    expect(t.size).toBe(TITLE_SIZES[TITLE_SIZES.length - 1]);
    expect(t.truncated).toBe(true);
    expect(t.lines).toHaveLength(TITLE_MAX_LINES);
  });
});

describe("renderCardSvg", () => {
  const base = { label: "Writing", kicker: "#magento", footer: "mounir1.github.io/blog/x", siteName: "Mounir Abderrahmani" };

  it("escapes hostile text and keeps long titles to three lines", () => {
    const svg = renderCardSvg({ ...base, title: `</text><script>alert("x")</script> & ${"word ".repeat(60)}` });
    expect(svg).not.toContain("<script");
    expect(svg).toContain("&lt;/text&gt;&lt;script&gt;");
    const titleTexts = svg.match(/<text [^>]*font-weight="700" fill="#f8fafc" xml:space="preserve">/g) ?? [];
    expect(titleTexts).toHaveLength(3);
    expect(svg).toMatch(/…<\/tspan><\/text>/);
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg).toContain('width="1200" height="630"');
  });

  it("draws a logo tile only when a logo is given", () => {
    expect(renderCardSvg({ ...base, title: "T" })).not.toContain("<image");
    const svg = renderCardSvg({ ...base, title: "T", logo: { href: "data:image/png;base64,AAAA", width: 200, height: 50 } });
    expect(svg).toContain('<image x="902" y="80" width="200" height="50" href="data:image/png;base64,AAAA"/>');
  });
});

describe("ogCardPath", () => {
  it("maps pages to files under /og and refuses unsafe slugs", () => {
    expect(ogCardPath("home")).toBe("/og/home.jpg");
    expect(ogCardPath("project", "nava-pms")).toBe("/og/nava-pms.jpg");
    expect(ogCardPath("post", "hello")).toBe("/og/blog/hello.jpg");
    expect(ogCardPath("page", "projects")).toBe("/og/projects.jpg");
    expect(() => ogCardPath("project", "../x")).toThrow(/bad slug/);
    expect(() => ogCardPath("post", "")).toThrow(/bad slug/);
  });
});
