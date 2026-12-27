/**
 * Build-time blog pages. Published posts are read from Firestore's public
 * REST API (firestore.rules allow reading published posts without
 * credentials), then written as static dist/blog/<slug>/index.html pages with
 * their own head, BlogPosting JSON-LD and the post as plain HTML, so crawlers
 * see real text. A post published after the last deploy still works through
 * the SPA route; its static page and sitemap entry arrive with the next deploy.
 *
 * Network failure never fails the build: no posts, no blog pages.
 */
import { parseMarkdown, postPath, type Inline } from "../../src/lib/blog";
import { metaDescription, pageTitle } from "../../src/lib/page-meta";
import { ogCardPath } from "../og/og-card";
import { absolute, rewriteSubpageHead, SITE, type SitemapExtra } from "./seo-content";

export interface BuildPost {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tags: string[];
  coverImage?: string;
  publishedAt: number;
  updatedAt: number;
}

type FsValue = { stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; arrayValue?: { values?: FsValue[] } };

const str = (v?: FsValue) => v?.stringValue ?? "";
const num = (v?: FsValue) => Number(v?.integerValue ?? v?.doubleValue ?? 0);

/** Parses a Firestore runQuery response into posts; drops rows without a usable slug. */
export function parseRunQuery(rows: { document?: { fields?: Record<string, FsValue> } }[]): BuildPost[] {
  return rows
    .map((r) => r.document?.fields)
    .filter((f): f is Record<string, FsValue> => !!f && f.published?.booleanValue === true)
    .map((f) => ({
      title: str(f.title),
      slug: str(f.slug),
      excerpt: str(f.excerpt),
      content: str(f.content),
      tags: (f.tags?.arrayValue?.values ?? []).map(str).filter(Boolean),
      coverImage: str(f.coverImage) || undefined,
      publishedAt: num(f.publishedAt) || num(f.createdAt),
      updatedAt: num(f.updatedAt) || num(f.publishedAt),
    }))
    .filter((p) => p.title && /^[a-z0-9-]{1,80}$/.test(p.slug))
    .sort((a, b) => b.publishedAt - a.publishedAt);
}

export async function fetchPublishedPosts(projectId = "mounircvapp", fetcher: typeof fetch = fetch): Promise<BuildPost[]> {
  try {
    const res = await fetcher(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "posts" }],
          where: { fieldFilter: { field: { fieldPath: "published" }, op: "EQUAL", value: { booleanValue: true } } },
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseRunQuery((await res.json()) as { document?: { fields?: Record<string, FsValue> } }[]);
  } catch (e) {
    console.warn(`[seo] blog posts not fetched (${(e as Error).message}); building without blog pages`);
    return [];
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inlineHtml(runs: Inline[]): string {
  return runs
    .map((r) => {
      switch (r.kind) {
        case "bold": return `<strong>${esc(r.text)}</strong>`;
        case "italic": return `<em>${esc(r.text)}</em>`;
        case "code": return `<code>${esc(r.text)}</code>`;
        case "link": return `<a href="${esc(r.href)}">${esc(r.text)}</a>`;
        default: return esc(r.text);
      }
    })
    .join("");
}

export function postBodyHtml(content: string): string {
  return parseMarkdown(content)
    .map((b) => {
      switch (b.kind) {
        case "h2": return `<h2>${inlineHtml(b.inline)}</h2>`;
        case "h3": return `<h3>${inlineHtml(b.inline)}</h3>`;
        case "quote": return `<blockquote>${inlineHtml(b.inline)}</blockquote>`;
        case "ul":
        case "ol": return `<${b.kind}>${b.items.map((i) => `<li>${inlineHtml(i)}</li>`).join("")}</${b.kind}>`;
        case "code": return `<pre><code>${esc(b.text)}</code></pre>`;
        default: return `<p>${inlineHtml(b.inline)}</p>`;
      }
    })
    .join("\n      ");
}

const isoDay = (ms: number) => (ms > 0 ? new Date(ms).toISOString().slice(0, 10) : undefined);

/** Sitemap entries for the post pages, each with its own last-modified day. */
export function postSitemapEntries(posts: BuildPost[]): SitemapExtra[] {
  return posts.map((p) => ({ path: postPath(p.slug), lastmod: isoDay(p.updatedAt || p.publishedAt) }));
}

export function buildPostPages(baseHtml: string, posts: BuildPost[]): Array<{ path: string; html: string }> {
  return posts.map((p) => {
    const path = postPath(p.slug);
    const url = `${SITE.url}${path}`;
    const description = metaDescription(p.excerpt || p.content);
    const image = p.coverImage ? absolute(p.coverImage) : SITE.image;
    const published = new Date(p.publishedAt || Date.now()).toISOString();
    const keywords = p.tags.join(", ");
    const sub = (html: string, re: RegExp, value: string) => {
      if (!re.test(html)) throw new Error(`blog page template is missing ${re}`);
      return html.replace(re, () => value);
    };
    const ld = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "@id": `${url}#post`,
          headline: p.title,
          description: p.excerpt || description,
          datePublished: published,
          dateModified: new Date(p.updatedAt || p.publishedAt || Date.now()).toISOString(),
          author: { "@type": "Person", "@id": `${SITE.url}/#person`, name: SITE.name, url: SITE.url },
          publisher: { "@type": "Person", "@id": `${SITE.url}/#person`, name: SITE.name, url: SITE.url },
          mainEntityOfPage: url,
          url,
          inLanguage: "en",
          image,
          ...(keywords ? { keywords } : {}),
          isPartOf: { "@type": "WebSite", "@id": `${SITE.url}/#website`, name: SITE.name, url: `${SITE.url}/` },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
            { "@type": "ListItem", position: 2, name: "Writing", item: `${SITE.url}/#blog` },
            { "@type": "ListItem", position: 3, name: p.title, item: url },
          ],
        },
      ],
    }).replace(/</g, "\\u003c");
    let html = rewriteSubpageHead(baseHtml, {
      kind: "blog",
      title: pageTitle(p.title),
      description,
      url,
      image: p.coverImage,
      card: ogCardPath("post", p.slug),
      imageAlt: `${p.title} · by ${SITE.name}`,
    });
    html = sub(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">\n${ld}\n    </script>`);
    html = sub(
      html,
      /<main id="seo-fallback"[\s\S]*?<\/main>/,
      `<main id="seo-fallback" style="max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.7;">
      <p><a href="${SITE.url}/">${esc(SITE.name)}</a> › <a href="${SITE.url}/#blog">Writing</a></p>
      <article>
      <h1 style="font-size:1.9rem;margin:0 0 .5rem;">${esc(p.title)}</h1>
      <p><time datetime="${published}">${new Date(published).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time></p>
      ${p.excerpt ? `<p><strong>${esc(p.excerpt)}</strong></p>` : ""}
      ${postBodyHtml(p.content)}
      </article>
      <p><a href="${SITE.url}/#book">Book a call</a> · <a href="${SITE.url}/#projects">Projects</a></p>
    </main>`,
    );
    return { path, html };
  });
}
