/**
 * Search, category filter and sort for project lists. Shared by the home
 * page's Projects section and the /projects/ index so both filter alike.
 * Pure functions over the fields they read, so seed and live data both fit.
 */
import { PROJECT_CATEGORIES } from "@/hooks/useProjects";

export const ALL_CATEGORIES = "All";

export interface FilterableProject {
  title: string;
  description: string;
  category: string;
  technologies?: string[];
}

export interface SortableProject {
  title: string;
  featured?: boolean;
  priority?: number;
  startDate?: string;
  createdAt?: number;
}

/**
 * "All" plus every category in use, sorted: the canonical vocabulary and any
 * category set in the admin panel both become chips without a code change.
 */
export function categoryFilters(projects: { category: string }[]): string[] {
  const known = new Set<string>(PROJECT_CATEGORIES);
  for (const p of projects) if (p.category) known.add(p.category);
  const used = [...known].filter((c) => projects.some((p) => p.category === c)).sort((a, b) => a.localeCompare(b));
  return [ALL_CATEGORIES, ...used];
}

export function categoryCounts(projects: { category: string }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of projects) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return counts;
}

/** Case-insensitive match on title, description or any technology, within a category ("All" = any). */
export function matchesProjectFilter(p: FilterableProject, category: string, search: string): boolean {
  if (category !== ALL_CATEGORIES && p.category !== category) return false;
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return (
    p.title.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q) ||
    (p.technologies || []).some((t) => t.toLowerCase().includes(q))
  );
}

export function filterProjects<T extends FilterableProject>(projects: T[], category: string, search: string): T[] {
  return projects.filter((p) => matchesProjectFilter(p, category, search));
}

export type ProjectSort = "featured" | "newest" | "az";

export const PROJECT_SORTS: { value: ProjectSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "az", label: "A–Z" },
];

export const isProjectSort = (v: unknown): v is ProjectSort => PROJECT_SORTS.some((s) => s.value === v);

/** Start date when the project has one, else when it was added; 0 when neither is known. */
const started = (p: SortableProject) => (p.startDate ? Date.parse(p.startDate) : NaN) || p.createdAt || 0;

const byTitle = (a: SortableProject, b: SortableProject) => a.title.localeCompare(b.title, "en", { sensitivity: "base" });

/** Returns a sorted copy. Featured: featured first, then the admin priority (the home page's order). */
export function sortProjects<T extends SortableProject>(projects: T[], sort: ProjectSort): T[] {
  const list = [...projects];
  if (sort === "az") return list.sort(byTitle);
  if (sort === "newest") return list.sort((a, b) => started(b) - started(a) || byTitle(a, b));
  return list.sort(
    (a, b) => Number(b.featured === true) - Number(a.featured === true) || (b.priority ?? 0) - (a.priority ?? 0) || byTitle(a, b),
  );
}
