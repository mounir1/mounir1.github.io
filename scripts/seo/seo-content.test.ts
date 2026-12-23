import { describe, expect, it } from "vitest";
import { buildJsonLd, buildLlmsTxt, buildSitemap, fillRegion, renderFallbackHtml } from "./seo-content";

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
