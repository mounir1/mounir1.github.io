import { describe, expect, it } from "vitest";
import { buildAdminPage, buildJsonLd, buildLlmsTxt, buildProjectPages, buildProjectsIndexPage, buildSitemap, buildTestimonialPage, fillRegion, renderFallbackHtml, rewriteSubpageHead, withCardTags } from "./seo-content";

/** Every value in a JSON-LD tree is present: no "", null, undefined or []. */
const assertNoEmptyValues = (node: unknown, at = "$"): void => {
  expect(node, at).not.toBeUndefined();
  expect(node, at).not.toBeNull();
  if (typeof node === "string") expect(node.trim(), at).not.toBe("");
  else if (Array.isArray(node)) {
    expect(node.length, at).toBeGreaterThan(0);
    node.forEach((v, i) => assertNoEmptyValues(v, `${at}[${i}]`));
  } else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) assertNoEmptyValues(v, `${at}.${k}`);
};

describe("seo content", () => {
  it("emits valid JSON-LD that cannot close its script tag", () => {
    const raw = buildJsonLd();
    expect(raw).not.toMatch(/<\/script/i);
    const json = JSON.parse(raw);
    const types = json["@graph"].map((g: { "@type": string }) => g["@type"]);
    expect(types).toEqual(["WebSite", "ProfilePage", "Person", "ItemList"]);
    assertNoEmptyValues(json);
    const person = json["@graph"][2];
    expect(person.address.addressCountry).toBe("DZ");
    expect(person.sameAs.length).toBeGreaterThan(1);
    expect(person.knowsAbout.length).toBeGreaterThan(5);
    const items = json["@graph"][3].itemListElement;
    expect(items.length).toBeGreaterThan(5);
    // Each list item points at its own page on this site, with the same @id that page uses.
    for (const { item } of items) {
      expect(item.url).toMatch(/^https:\/\/mounir1\.github\.io\/projects\/[a-z0-9-]+\/$/);
      expect(item["@id"]).toBe(`${item.url}#work`);
    }
  });

  it("renders one h1 and escaped crawler text", () => {
    const html = renderFallbackHtml();
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("Selected projects");
  });

  it("builds llms.txt and sitemap", () => {
    expect(buildLlmsTxt()).toMatch(/^# Mounir Abderrahmani/);
    const llms = buildLlmsTxt();
    expect(llms).toContain("## About");
    expect(llms).toMatch(/- Location: Algiers, Algeria/);
    expect(llms).not.toMatch(/undefined|: \n/);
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
    <meta property="og:image" content="i"><meta property="og:image:width" content="1200"><meta property="og:image:alt" content="home alt">
    <meta name="twitter:url" content="u"><meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="i"><meta name="twitter:image:alt" content="home alt">
    <link rel="alternate" hreflang="en" href="https://mounir1.github.io/"><link rel="alternate" hreflang="x-default" href="https://mounir1.github.io/">
    <script type="application/ld+json">{}</script></head><body><div id="root"><main id="seo-fallback">home</main></div></body></html>`;

  it("writes one page per visible project with unique slugs and its own head", async () => {
    const { projectSlug } = await import("../../src/lib/project-slug");
    const pages = buildProjectPages(base);
    expect(pages.length).toBeGreaterThan(10);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    for (const { path, html } of pages) {
      expect(path).toMatch(/^\/projects\/[a-z0-9-]+\/$/);
      expect(html).toContain(`<link rel="canonical" href="https://mounir1.github.io${path}">`);
      expect(html).not.toMatch(/profile:|\/profile\.webp/);
      expect(html).not.toContain("home alt");
      expect(html.match(/<h1/g)).toHaveLength(1);
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
      assertNoEmptyValues(ld);
      const [work, crumbs] = ld["@graph"];
      expect(work["@type"]).toBe("CreativeWork");
      expect(work.url).toBe(`https://mounir1.github.io${path}`);
      expect(work.author["@id"]).toBe("https://mounir1.github.io/#person");
      expect(crumbs["@type"]).toBe("BreadcrumbList");
      expect(crumbs.itemListElement.at(-1).item).toBe(work.url);
      const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      const title = decode(html.match(/<title>([^<]*)<\/title>/)![1]);
      const desc = decode(html.match(/name="description" content="([^"]*)"/)![1]);
      expect(title.length, title).toBeLessThanOrEqual(60);
      expect(desc.length, desc).toBeGreaterThanOrEqual(120);
      expect(desc.length, desc).toBeLessThanOrEqual(160);
      // hreflang names the page itself, not the home page.
      expect(html.match(/hreflang="[^"]+" href="([^"]*)"/g)!.every((t) => t.endsWith(`href="https://mounir1.github.io${path}"`))).toBe(true);
      // Each page shares its own generated card, never the WebP cover.
      const card = `https://mounir1.github.io/og/${path.split("/")[2]}.jpg`;
      expect(html.match(/property="og:image" content="([^"]*)"/g)).toEqual([`property="og:image" content="${card}"`]);
      expect(html).toContain(`<meta name="twitter:image" content="${card}">`);
      expect(html).toContain('<meta property="og:image:width" content="1200">');
    }
    expect(new Set(pages.map((p) => p.html.match(/<title>([^<]*)<\/title>/)![1])).size).toBe(pages.length);
    expect(new Set(pages.map((p) => p.html.match(/name="description" content="([^"]*)"/)![1])).size).toBe(pages.length);
    expect(projectSlug("Nava PMS — Hospitality Property Management Front-End")).toBe("nava-pms");
  });

  it("writes a noindex admin shell without the home page's SEO payload", () => {
    const html = buildAdminPage(base.replace("<title>x</title>", '<title>x</title><meta name="robots" content="index, follow">'));
    expect(html).toContain("<title>Admin — Mounir Abderrahmani</title>");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toMatch(/application\/ld\+json|seo-fallback|\/profile\.webp/);
    expect(html).toContain('<div id="root">');
    expect(html).toContain('<meta property="og:url" content="https://mounir1.github.io/admin">');
    expect(() => buildAdminPage("<html></html>")).toThrow(/missing/);
  });

  it("writes a noindex testimonial-request shell with its own preview text", () => {
    const html = buildTestimonialPage(base.replace("<title>x</title>", '<title>x</title><meta name="robots" content="index, follow">'));
    expect(html).toContain("<title>Share your feedback — Mounir Abderrahmani</title>");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain('<link rel="canonical" href="https://mounir1.github.io/testimonial/">');
    expect(html).toContain('<meta property="og:url" content="https://mounir1.github.io/testimonial/">');
    expect(html).toContain('<meta name="twitter:url" content="https://mounir1.github.io/testimonial/">');
    expect(html).toContain('<meta property="og:title" content="Share your feedback — Mounir Abderrahmani">');
    expect(html).toMatch(/<meta name="description" content="Worked with Mounir Abderrahmani\?/);
    expect(html).toMatch(/<meta name="twitter:description" content="Worked with/);
    expect(html).not.toMatch(/application\/ld\+json|seo-fallback|\/profile\.webp/);
    expect(() => buildTestimonialPage("<html></html>")).toThrow(/missing/);
  });

  it("fails loudly when the template loses a tag it rewrites", () => {
    expect(() => buildProjectPages("<html></html>")).toThrow(/missing/);
  });

  it("escapes the text it writes into the head", () => {
    const html = rewriteSubpageHead(base, { kind: "test", title: 'A & "B"', description: "<x>", url: "https://mounir1.github.io/x/", imageAlt: "alt" });
    expect(html).toContain("<title>A &amp; &quot;B&quot;</title>");
    expect(html).toContain('<meta name="description" content="&lt;x&gt;">');
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta name="twitter:image:alt" content="alt">');
  });

  it("points a page with a card at it, with its size, type and large Twitter preview", () => {
    const noTwitterCard = base.replace(/<meta name="twitter:card"[^>]*>/, "");
    const html = rewriteSubpageHead(noTwitterCard, {
      kind: "test",
      title: "T",
      description: "D",
      url: "https://mounir1.github.io/x/",
      image: "/cover.webp",
      card: "/og/x.jpg",
      imageAlt: 'X "card"',
    });
    const one = (re: RegExp) => expect(html.match(new RegExp(re, "g")) ?? [], String(re)).toHaveLength(1);
    one(/<meta property="og:image" content="https:\/\/mounir1\.github\.io\/og\/x\.jpg">/);
    one(/<meta name="twitter:image" content="https:\/\/mounir1\.github\.io\/og\/x\.jpg">/);
    one(/<meta property="og:image:width" content="1200">/);
    one(/<meta property="og:image:height" content="630">/);
    one(/<meta property="og:image:type" content="image\/jpeg">/);
    one(/<meta name="twitter:card" content="summary_large_image">/);
    one(/<meta property="og:image:alt" content="X &quot;card&quot;">/);
    one(/<meta name="twitter:image:alt" content="X &quot;card&quot;">/);
    expect(html.match(/property="og:image"/g)).toHaveLength(1);
    expect(html).not.toContain("cover.webp");
    // Idempotent: tags already present are updated, not duplicated.
    expect(withCardTags(withCardTags(html))).toBe(html);
  });

  it("uses a per-entry lastmod in the sitemap when one is given", () => {
    const sm = buildSitemap("2026-12-24", ["/a/", { path: "/b/", lastmod: "2026-01-02" }, { path: "/c/" }]);
    expect(sm).toMatch(/<loc>https:\/\/mounir1\.github\.io\/a\/<\/loc>\s*<lastmod>2026-12-24<\/lastmod>/);
    expect(sm).toMatch(/<loc>https:\/\/mounir1\.github\.io\/b\/<\/loc>\s*<lastmod>2026-01-02<\/lastmod>/);
    expect(sm).toMatch(/<loc>https:\/\/mounir1\.github\.io\/c\/<\/loc>\s*<lastmod>2026-12-24<\/lastmod>/);
  });

  it("lists every project page in the sitemap", () => {
    const sm = buildSitemap("2026-12-24");
    expect(sm.match(/<loc>/g)!.length).toBe(buildProjectPages(base).length + 2);
    expect(sm).toContain("<loc>https://mounir1.github.io/projects/</loc>");
  });
});

describe("projects index page", () => {
  const base = `<html><head><title>x</title><meta name="description" content="d"><link rel="canonical" href="c">
    <link rel="preload" as="image" href="/profile.webp" type="image/webp" fetchpriority="high">
    <meta property="og:type" content="profile"><meta property="profile:first_name" content="M">
    <meta property="og:url" content="u"><meta property="og:title" content="t"><meta property="og:description" content="d">
    <meta property="og:image" content="i"><meta property="og:image:width" content="1200"><meta property="og:image:alt" content="home alt">
    <meta name="twitter:url" content="u"><meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="i"><meta name="twitter:image:alt" content="home alt">
    <link rel="alternate" hreflang="en" href="https://mounir1.github.io/">
    <script type="application/ld+json">{}</script></head><body><div id="root"><main id="seo-fallback">home</main></div></body></html>`;
  const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const url = "https://mounir1.github.io/projects/";

  it("has its own head: title ≤ 60, description 120–160, canonical, og and hreflang on /projects/", () => {
    const { path, html } = buildProjectsIndexPage(base);
    expect(path).toBe("/projects/");
    const title = decode(html.match(/<title>([^<]*)<\/title>/)![1]);
    const desc = decode(html.match(/name="description" content="([^"]*)"/)![1]);
    expect(title.length, title).toBeLessThanOrEqual(60);
    expect(title).toMatch(/^Projects/);
    expect(desc.length, desc).toBeGreaterThanOrEqual(120);
    expect(desc.length, desc).toBeLessThanOrEqual(160);
    expect(html).toContain(`<link rel="canonical" href="${url}">`);
    expect(html).toContain(`<meta property="og:url" content="${url}">`);
    expect(html).toContain(`<meta name="twitter:url" content="${url}">`);
    expect(html).toContain('<meta property="og:type" content="website">');
    expect(html).toContain(`hreflang="en" href="${url}"`);
    expect(html).not.toMatch(/profile:|\/profile\.webp|home alt/);
  });

  it("emits CollectionPage + ItemList JSON-LD pointing at every project page, with no empty values", () => {
    const { html } = buildProjectsIndexPage(base);
    const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
    const ld = JSON.parse(raw);
    assertNoEmptyValues(ld);
    const [page, list, crumbs] = ld["@graph"];
    expect(page["@type"]).toBe("CollectionPage");
    expect(page.url).toBe(url);
    expect(page.mainEntity["@id"]).toBe(list["@id"]);
    expect(list["@type"]).toBe("ItemList");
    const projectPaths = buildProjectPages(base).map((p) => `https://mounir1.github.io${p.path}`);
    expect(list.itemListElement.map((i: { url: string }) => i.url)).toEqual(projectPaths);
    expect(list.numberOfItems).toBe(projectPaths.length);
    expect(list.itemListElement.map((i: { position: number }) => i.position)).toEqual(projectPaths.map((_, i) => i + 1));
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.at(-1).item).toBe(url);
  });

  it("lists every project as a link in the crawler fallback, under one h1", () => {
    const { html } = buildProjectsIndexPage(base);
    const main = html.match(/<main id="seo-fallback"[\s\S]*?<\/main>/)![0];
    expect(main.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(main).not.toMatch(/<script/i);
    for (const { path } of buildProjectPages(base)) expect(main).toContain(`<a href="${path}">`);
  });

  it("preloads the route chunks it is given and fails loudly on a broken template", () => {
    const { html } = buildProjectsIndexPage(base, ["assets/js/ProjectsIndex-abc.js"]);
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/js/ProjectsIndex-abc.js">');
    expect(() => buildProjectsIndexPage("<html></html>")).toThrow(/missing/);
  });

  it("project pages put /projects/ (not /#projects) in their breadcrumbs, and llms.txt links it", () => {
    for (const { html } of buildProjectPages(base)) {
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
      expect(ld["@graph"][1].itemListElement[1].item).toBe(url);
      expect(html).not.toContain("/#projects");
    }
    expect(buildLlmsTxt()).toContain(`[Projects](${url})`);
  });
});
