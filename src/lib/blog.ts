/**
 * Blog posts: data shape, URL slugs and a deliberately small Markdown subset.
 *
 * The parser returns plain data (blocks of text runs), never HTML: posts are
 * rendered as React elements, so nothing typed in the admin can inject markup
 * or scripts into the page. Supported: "## " / "### " headings, "- " lists,
 * "1. " lists, "> " quotes, ``` code fences, blank-line paragraphs, and inline
 * **bold**, *italic*, `code` and [text](https://link).
 */

import { asMillis, asString, asStringArray } from "./doc-shape";

export const POSTS_COLLECTION = "posts";

export interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tags: string[];
  coverImage?: string;
  published: boolean;
  publishedAt: number;
  createdAt: number;
  updatedAt: number;
}

export type PostInput = Omit<Post, "id" | "createdAt" | "updatedAt">;

/**
 * A post as read from Firestore, coerced to the shape the pages rely on. A
 * hand-edited document with no dates (or a Timestamp), no content or a
 * missing excerpt used to throw in `toISOString()` / `.slice()` and blank the
 * whole post page; now it renders with what it has.
 */
export function normalizePost(id: string, raw: Record<string, unknown>): Post {
  const title = asString(raw.title);
  const coverImage = asString(raw.coverImage);
  return {
    id,
    title,
    slug: asString(raw.slug) || postSlug(title) || id,
    excerpt: asString(raw.excerpt),
    content: asString(raw.content),
    tags: asStringArray(raw.tags),
    ...(coverImage ? { coverImage } : {}),
    published: raw.published === true,
    publishedAt: asMillis(raw.publishedAt),
    createdAt: asMillis(raw.createdAt),
    updatedAt: asMillis(raw.updatedAt),
  };
}

/** ISO date for `<time dateTime>` and structured data; never throws on a missing date. */
export const isoDate = (ms: number): string | undefined =>
  Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : undefined;

export const EMPTY_POST: PostInput = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  tags: [],
  coverImage: "",
  published: false,
  publishedAt: 0,
};

export function postSlug(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const postPath = (slug: string) => `/blog/${slug}/`;

export const formatPostDate = (ms: number) =>
  Number.isFinite(ms) && ms > 0
    ? new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";

/** Minutes at ~220 words a minute, never less than 1. */
export function readingMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/** Published posts, newest first. */
export function sortPosts(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => (b.publishedAt || b.createdAt) - (a.publishedAt || a.createdAt));
}

// ── Markdown subset ─────────────────────────────────────────────────────────

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "code"; text: string }
  | { kind: "link"; text: string; href: string };

export type Block =
  | { kind: "h2" | "h3" | "p" | "quote"; inline: Inline[] }
  | { kind: "ul" | "ol"; items: Inline[][] }
  | { kind: "code"; text: string };

const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/g;

/** Only http(s), mailto and same-site paths become links; anything else stays text. */
export function safeHref(href: string): string | null {
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) return href;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (href.startsWith("#")) return href;
  return null;
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const tok = m[0];
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: "text", text: text.slice(last, at) });
    if (tok.startsWith("**")) out.push({ kind: "bold", text: tok.slice(2, -2) });
    else if (tok.startsWith("`")) out.push({ kind: "code", text: tok.slice(1, -1) });
    else if (tok.startsWith("[")) {
      const [, label, href] = tok.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? [];
      const safe = href ? safeHref(href) : null;
      out.push(safe ? { kind: "link", text: label, href: safe } : { kind: "text", text: label ?? tok });
    } else out.push({ kind: "italic", text: tok.slice(1, -1) });
    last = at + tok.length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", inline: parseInline(para.join(" ")) });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (t.startsWith("```")) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith("```"); i++) code.push(lines[i]);
      blocks.push({ kind: "code", text: code.join("\n") });
      continue;
    }
    if (!t) { flush(); continue; }
    const h = t.match(/^(#{2,3})\s+(.*)$/);
    if (h) { flush(); blocks.push({ kind: h[1].length === 2 ? "h2" : "h3", inline: parseInline(h[2]) }); continue; }
    if (t.startsWith("> ")) { flush(); blocks.push({ kind: "quote", inline: parseInline(t.slice(2)) }); continue; }
    const ul = t.match(/^[-*]\s+(.*)$/);
    const ol = t.match(/^\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const prev = blocks[blocks.length - 1];
      const item = parseInline((ul ?? ol)![1]);
      if (prev && prev.kind === kind) prev.items.push(item);
      else blocks.push({ kind, items: [item] });
      continue;
    }
    para.push(t);
  }
  flush();
  return blocks;
}
