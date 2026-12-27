/**
 * Pure helpers for the project page: reading order, previous/next, related
 * projects and share links. Kept free of React so they are cheap to test.
 */
import { projectSlug } from "@/lib/project-slug";

interface NavProject {
  id: string;
  title: string;
  category: string;
  technologies?: string[];
  tags?: string[];
  priority?: number;
}

/** The public reading order: highest priority first; ties keep their input order. */
export function orderProjects<T extends NavProject>(projects: readonly T[]): T[] {
  return [...projects].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

export interface Adjacent<T> {
  project?: T;
  prev?: T;
  next?: T;
}

/**
 * The project at `slug` and its neighbours in `ordered`, wrapping at both ends.
 * With two projects the other one is only "next" (never shown twice); with one
 * there are no neighbours.
 */
export function adjacentProjects<T extends NavProject>(ordered: readonly T[], slug: string): Adjacent<T> {
  const index = ordered.findIndex((p) => projectSlug(p.title) === slug);
  if (index < 0) return {};
  const project = ordered[index];
  if (ordered.length < 2) return { project };
  const next = ordered[(index + 1) % ordered.length];
  const prev = ordered[(index - 1 + ordered.length) % ordered.length];
  return { project, next, prev: prev.id === next.id ? undefined : prev };
}

const norm = (s: string) => s.trim().toLowerCase();

/** Technologies (case-insensitive) that both projects list, in `of`'s order. */
export function sharedTechnologies(of: NavProject, other: NavProject): string[] {
  const theirs = new Set((other.technologies ?? []).map(norm));
  return (of.technologies ?? []).filter((t) => theirs.has(norm(t)));
}

/**
 * Up to `limit` projects most like `project`: each shared technology counts 1,
 * the same category 2, a shared tag 0.5. Projects with nothing in common are
 * left out; ties go to the higher priority, then the input order.
 */
export function relatedProjects<T extends NavProject>(project: NavProject, all: readonly T[], limit = 3): T[] {
  const tags = new Set((project.tags ?? []).map(norm));
  return all
    .filter((p) => p.id !== project.id)
    .map((p, i) => {
      const tech = sharedTechnologies(project, p).length;
      const tag = (p.tags ?? []).filter((t) => tags.has(norm(t))).length;
      const score = tech + (norm(p.category) === norm(project.category) ? 2 : 0) + tag * 0.5;
      return { p, i, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (b.p.priority ?? 0) - (a.p.priority ?? 0) || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.p);
}

/** LinkedIn's share dialog for a URL (it reads the page's own Open Graph tags). */
export const linkedInShareUrl = (url: string) =>
  `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
