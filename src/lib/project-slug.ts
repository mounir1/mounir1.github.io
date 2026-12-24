/**
 * URL slug for a project page: the short name before " — ", lowercased,
 * accents stripped. "Nava PMS — Hospitality …" → "nava-pms".
 * Shared by the build (static pages, sitemap) and the app route, so both
 * always agree. Changing it changes public URLs: add a redirect if you do.
 */
export function projectSlug(title: string): string {
  const short = title.split(/\s+[—–]\s+/)[0] ?? title;
  return short
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const projectPath = (title: string) => `/projects/${projectSlug(title)}/`;
