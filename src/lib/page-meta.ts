/**
 * Head tags for client-side navigation between routes. Every route sets its
 * own values on mount instead of restoring "the previous" ones: on a direct
 * visit to /projects/<slug>/ the document starts with that project's static
 * head, so a restore would carry it over to the home page.
 */
export const SITE_URL = "https://mounir1.github.io";

/** Must match index.html (page-meta.test.ts checks it). */
export const HOME_META = {
  title: "Mounir Abderrahmani — Senior Full-Stack Developer (Hotel ERP, Magento, React)",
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
}
