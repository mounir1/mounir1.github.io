/**
 * Head tags for client-side navigation between routes. Every route sets its
 * own values on mount instead of restoring "the previous" ones: on a direct
 * visit to /projects/<slug>/ the document starts with that project's static
 * head, so a restore would carry it over to the home page.
 */
export const SITE_URL = "https://mounir1.github.io";
export const SITE_NAME = "Mounir Abderrahmani";

/** Search results cut titles at ~60 characters and descriptions at ~160. */
export const MAX_TITLE = 60;
export const MIN_DESCRIPTION = 120;
export const MAX_DESCRIPTION = 155;

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** Cuts at the last word boundary that fits and marks the cut with "…". */
const clip = (s: string, max: number) => {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, "")}…`;
};

/**
 * Title for a project or post page, ≤ MAX_TITLE characters. Prefers
 * "<title> — <name>", then the full title alone (its subtitle carries the
 * keywords), then "<short title> — <name>", where the short title is the part
 * before " — ". Shared by the static pages and the SPA routes so both agree.
 */
export function pageTitle(title: string): string {
  const t = squash(title);
  const short = t.split(" — ")[0];
  for (const c of [`${t} — ${SITE_NAME}`, t, `${short} — ${SITE_NAME}`]) if (c.length <= MAX_TITLE) return c;
  return clip(t, MAX_TITLE);
}

/**
 * Meta description of MIN_DESCRIPTION–MAX_DESCRIPTION characters: long text
 * is cut at a word, short text gets the author line so the snippet is not a
 * fragment.
 */
export function metaDescription(text: string): string {
  let d = squash(text);
  if (d.length < MIN_DESCRIPTION) {
    const by = `By ${SITE_NAME}, senior full-stack developer (React, ERP, Magento).`;
    d = d ? `${/[.!?…]$/.test(d) ? d : `${d}.`} ${by}` : by;
  }
  return clip(d, MAX_DESCRIPTION);
}

/** Must match index.html (page-meta.test.ts checks it). */
export const HOME_META = {
  title: "Mounir Abderrahmani — Full-Stack Developer (React, Magento)",
  description:
    "Senior full-stack developer, 10+ years: hotel ERP/PMS front-ends (Ext JS, React), Magento 2 e-commerce and enterprise integrations. Remote from Algeria.",
  path: "/",
};

/**
 * Keeps the current route out of search results. Rewrites the one robots tag
 * from index.html (two conflicting tags are left to each crawler to resolve)
 * and returns a function that restores it.
 */
export function setNoindex(): () => void {
  let tag = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  const created = !tag;
  if (!tag) {
    tag = document.createElement("meta");
    tag.name = "robots";
    document.head.appendChild(tag);
  }
  const prev = tag.content;
  tag.content = "noindex";
  return () => {
    if (created) tag.remove();
    else tag.content = prev;
  };
}

export function setPageMeta({ title, description, path }: { title: string; description: string; path: string }): void {
  document.title = title;
  document.head.querySelector('meta[name="description"]')?.setAttribute("content", description);
  document.head.querySelector('link[rel="canonical"]')?.setAttribute("href", `${SITE_URL}${path}`);
  document.head.querySelector('meta[property="og:url"]')?.setAttribute("content", `${SITE_URL}${path}`);
  document.head.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
  document.head.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
  document.head.querySelector('meta[name="twitter:url"]')?.setAttribute("content", `${SITE_URL}${path}`);
  document.head.querySelector('meta[name="twitter:title"]')?.setAttribute("content", title);
  document.head.querySelector('meta[name="twitter:description"]')?.setAttribute("content", description);
}
