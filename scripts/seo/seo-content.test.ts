import { describe, expect, it } from "vitest";
import { buildAdminPage, buildJsonLd, buildLlmsTxt, buildProjectPages, buildSitemap, fillRegion, renderFallbackHtml } from "./seo-content";

describe("seo content", () => {
  it("emits valid JSON-LD that cannot close its script tag", () => {
    const raw = buildJsonLd();
    expect(raw).not.toMatch(/<\/script/i);
    const json = JSON.parse(raw);
    const types = json["@graph"].map((g: { "@type": string }) => g["@type"]);
    expect(types).toEqual(["ProfilePage", "Person", "ItemList"]);
    expect(json["@graph"][2].itemListElement.length).toBeGreaterThan(5);
  });

  it("renders one h1 and escaped crawler text", () => {
    const html = renderFallbackHtml();
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("Selected projects");
  });

  it("builds llms.txt and sitemap", () => {
    expect(buildLlmsTxt()).toMatch(/^# Mounir Abderrahmani/);
    expect(buildSitemap("2026-12-23")).toContain("<lastmod>2026-12-23</lastmod>");
  });

  it("replaces a marked region including its markers, and fails loudly without one", () => {
    expect(fillRegion("a<!--seo:x-->old<!--/seo:x-->b", "x", "$1new")).toBe("a$1newb");
    expect(() => fillRegion("nothing", "x", "y")).toThrow(/seo:x/);
  });
});

describe("project pages", () => {
  const base = `<html><head><title>x</title><meta name="description" content="d"><link rel="canonical" href="c">
    <link rel="preload" as="image" href="/profile.webp" type="image/webp" fetchpriority="high">
    <meta property="og:type" content="profile"><meta property="profile:first_name" content="M">
    <meta property="og:url" content="u"><meta property="og:title" content="t"><meta property="og:description" content="d">
    <meta property="og:image" content="i"><meta property="og:image:width" content="1200">
    <meta name="twitter:url" content="u"><meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="i">
    <script type="application/ld+json">{}</script></head><body><div id="root"><main id="seo-fallback">home</main></div></body></html>`;

  it("writes one page per visible project with unique slugs and its own head", async () => {
    const { projectSlug } = await import("../../src/lib/project-slug");
    const pages = buildProjectPages(base);
    expect(pages.length).toBeGreaterThan(10);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    for (const { path, html } of pages) {
      expect(path).toMatch(/^\/projects\/[a-z0-9-]+\/$/);
      expect(html).toContain(`<link rel="canonical" href="https://mounir1.github.io${path}">`);
      expect(html).not.toMatch(/profile:|og:image:width|\/profile\.webp/);
      expect(html.match(/<h1/g)).toHaveLength(1);
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
      expect(ld["@graph"][0]["@type"]).toBe("CreativeWork");
      const desc = html.match(/name="description" content="([^"]*)"/)![1];
      expect(desc.length).toBeLessThanOrEqual(160);
    }
    expect(projectSlug("Nava PMS — Hospitality Property Management Front-End")).toBe("nava-pms");
  });

  it("writes a noindex admin shell without the home page's SEO payload", () => {
    const html = buildAdminPage(base.replace("<title>x</title>", '<title>x</title><meta name="robots" content="index, follow">'));
    expect(html).toContain("<title>Admin — Mounir Abderrahmani</title>");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toMatch(/application\/ld\+json|seo-fallback|\/profile\.webp/);
    expect(html).toContain('<div id="root">');
    expect(() => buildAdminPage("<html></html>")).toThrow(/missing/);
  });

  it("fails loudly when the template loses a tag it rewrites", () => {
    expect(() => buildProjectPages("<html></html>")).toThrow(/missing/);
  });

  it("lists every project page in the sitemap", () => {
    const sm = buildSitemap("2026-12-24");
    expect(sm.match(/<loc>/g)!.length).toBe(buildProjectPages(base).length + 1);
  });
});
