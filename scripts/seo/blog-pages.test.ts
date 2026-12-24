import { describe, expect, it } from "vitest";
import { buildPostPages, parseRunQuery, postBodyHtml } from "./blog-pages";

const base = `<html><head><title>x</title><meta name="description" content="d"><link rel="canonical" href="c">
  <meta property="og:type" content="profile"><meta property="og:url" content="u"><meta property="og:title" content="t">
  <meta property="og:description" content="d"><meta property="og:image" content="i">
  <meta name="twitter:url" content="u"><meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="i">
  <script type="application/ld+json">{}</script></head><body><div id="root"><main id="seo-fallback">home</main></div></body></html>`;

const row = (f: Record<string, unknown>) => ({ document: { fields: f } });
const s = (v: string) => ({ stringValue: v });

describe("blog pages", () => {
  it("keeps published posts with valid slugs, newest first", () => {
    const posts = parseRunQuery([
      row({ title: s("Old"), slug: s("old"), published: { booleanValue: true }, publishedAt: { integerValue: "1" } }),
      row({ title: s("New"), slug: s("new"), published: { booleanValue: true }, publishedAt: { integerValue: "5" }, tags: { arrayValue: { values: [s("Odoo")] } } }),
      row({ title: s("Draft"), slug: s("draft"), published: { booleanValue: false } }),
      row({ title: s("Bad"), slug: s("Bad Slug"), published: { booleanValue: true } }),
      {},
    ]);
    expect(posts.map((p) => p.slug)).toEqual(["new", "old"]);
    expect(posts[0].tags).toEqual(["Odoo"]);
  });

  it("escapes post text in the static HTML", () => {
    expect(postBodyHtml("## <b>x</b>\n\nHello <script>")).toBe("<h2>&lt;b&gt;x&lt;/b&gt;</h2>\n      <p>Hello &lt;script&gt;</p>");
  });

  it("writes a page per post with its own head and article JSON-LD", () => {
    const [page] = buildPostPages(base, [{ title: "Odoo for retail", slug: "odoo-retail", excerpt: "Why.", content: "Body", tags: ["Odoo"], publishedAt: 1, updatedAt: 1 }]);
    expect(page.path).toBe("/blog/odoo-retail/");
    expect(page.html).toContain('<link rel="canonical" href="https://mounir1.github.io/blog/odoo-retail/">');
    expect(page.html).toContain("<title>Odoo for retail — Mounir Abderrahmani</title>");
    const ld = JSON.parse(page.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(ld["@graph"][0]["@type"]).toBe("BlogPosting");
    expect(page.html.match(/<h1/g)).toHaveLength(1);
  });
});
