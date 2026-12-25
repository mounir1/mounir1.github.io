import { useEffect, useMemo, useState } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { initialProjects } from "@/data/initial-projects";
import { asMillis, asNumber, asString, asStringArray } from "@/lib/doc-shape";

export type ProjectCategory = 
  | "Web Application"
  | "Mobile Application" 
  | "Enterprise Integration"
  | "E-commerce"
  | "Machine Learning"
  | "API Development"
  | "DevOps & Infrastructure"
  | "ERP Solutions"
  | "Hospitality Solutions"
  | "Education Technology"
  | "Training / Education"
  | "Data Platform"
  | "Other";

export type ProjectStatus = "completed" | "in-progress" | "in-development" | "active" | "maintenance" | "archived";

// Canonical vocabularies — the single source of truth shared by the admin
// editors and the public portfolio filters. Never hard-code these lists again.
export const PROJECT_CATEGORIES: ProjectCategory[] = [
  "Web Application",
  "Mobile Application",
  "Enterprise Integration",
  "E-commerce",
  "Machine Learning",
  "API Development",
  "DevOps & Infrastructure",
  "ERP Solutions",
  "Hospitality Solutions",
  "Education Technology",
  "Training / Education",
  "Data Platform",
  "Other",
];

export const PROJECT_STATUSES: ProjectStatus[] = [
  "active",
  "in-development",
  "in-progress",
  "completed",
  "maintenance",
  "archived",
];

export interface ClientInfo {
  name: string;
  industry: string;
  size: "startup" | "small" | "medium" | "large" | "enterprise";
  location: string;
  website?: string;
  isPublic: boolean;
}

export interface ProjectMetrics {
  usersReached?: number;
  performanceImprovement?: string;
  revenueImpact?: string;
  uptime?: string;
  customMetrics?: Record<string, string | number | boolean>;
}

export interface ProjectInput {
  title: string;
  description: string;
  longDescription?: string;
  category: ProjectCategory;
  status: ProjectStatus;
  achievements: string[];
  technologies: string[];
  tags: string[];
  image?: string;
  logo?: string;
  icon?: string;
  liveUrl?: string;
  githubUrl?: string;
  demoUrl?: string;
  caseStudyUrl?: string;
  featured: boolean;
  disabled: boolean;
  priority: number;
  startDate?: string;
  endDate?: string;
  duration?: string;
  clientInfo?: ClientInfo;
  metrics?: ProjectMetrics;
  challenges?: string[];
  solutions?: string[];
  teamSize?: number;
  role?: string;
  createdAt: number;
  updatedAt: number;
  version?: number;
}

export interface Project extends ProjectInput {
  id: string;
}

export const PROJECTS_COLLECTION = "projects";

// Default project template
export const DEFAULT_PROJECT: Omit<ProjectInput, 'title' | 'description' | 'category'> = {
  longDescription: "",
  status: "completed",
  achievements: [],
  technologies: [],
  tags: [],
  image: "",
  logo: "",
  icon: "",
  liveUrl: "",
  githubUrl: "",
  demoUrl: "",
  caseStudyUrl: "",
  featured: false,
  disabled: false,
  priority: 50,
  startDate: "",
  endDate: "",
  duration: "",
  clientInfo: {
    name: "",
    industry: "",
    size: "medium",
    location: "",
    website: "",
    isPublic: true
  },
  metrics: {
    usersReached: 0,
    performanceImprovement: "",
    revenueImpact: "",
    uptime: "",
    customMetrics: {}
  },
  challenges: [],
  solutions: [],
  teamSize: 1,
  role: "Full-Stack Developer",
  createdAt: Date.now(),
  updatedAt: Date.now(),
  version: 1
};

/**
 * A project document with the fields the public pages call string/array
 * methods on coerced to their expected types; every other field is kept as
 * stored. A hand-edited doc with no description, a number for a title or a
 * single string for `technologies` used to throw on the first search
 * keystroke (`.toLowerCase`, `.some`) or while building the project page slug.
 */
export function normalizeProject(id: string, raw: Record<string, unknown>): Project {
  const lists = (["challenges", "solutions"] as const).reduce<Partial<Project>>((acc, key) => {
    if (raw[key] !== undefined) acc[key] = asStringArray(raw[key]);
    return acc;
  }, {});
  return {
    ...(raw as Partial<Project>),
    ...lists,
    id,
    title: asString(raw.title),
    description: asString(raw.description),
    category: asString(raw.category) as ProjectCategory,
    technologies: asStringArray(raw.technologies),
    achievements: asStringArray(raw.achievements),
    tags: asStringArray(raw.tags),
    featured: raw.featured === true,
    disabled: raw.disabled === true,
    priority: asNumber(raw.priority),
    createdAt: asMillis(raw.createdAt),
    updatedAt: asMillis(raw.updatedAt),
  } as Project;
}

/**
 * @param adminMode — When true, includes disabled projects so the admin list
 * can show hidden entries and re-enable them. Public views (default) only
 * ever see non-disabled projects.
 */
export function useProjects(adminMode = false) {
  // Initial state, resolved during lazy init (no setState in the effect):
  // - public views start from the seed, sorted like live data, so they render
  //   at once. Firestore is deliberately loaded only after the page has
  //   painted (lib/firestore-client), and a project page needs its content to
  //   paint at all. The live snapshot replaces it with the same synced data.
  // - the admin starts empty while Firebase is on: seed rows carry phantom
  //   `local-*` ids that edits could not write to.
  const [projects, setProjects] = useState<Project[]>(() => {
    if (isFirebaseEnabled && adminMode) return [];
    const local = initialProjects.map((project, index) => ({ id: `local-${index}`, ...project }));
    const visible = adminMode ? local : local.filter(p => !p.disabled);
    return visible.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  });
  const [loading, setLoading] = useState(isFirebaseEnabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Local data already seeded via lazy init when Firebase is disabled
    if (!isFirebaseEnabled) {
      console.log('Using local project data - Firebase disabled in development');
      return;
    }

    let unsub: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const [{ collection, onSnapshot }, db] = await loadFirestore();
        if (cancelled) return;

        // Index-free by design — fetch the whole collection (single-field
        // auto-indexes always exist) and sort/filter client-side; a composite-
        // index query fails on any collection whose index was never deployed and
        // would silently fall back to local data with phantom `local-*` ids that
        // admin edits can't write to. Admin still sees disabled projects —
        // otherwise hiding a project removes it from the admin list permanently.
        unsub = onSnapshot(
          collection(db, PROJECTS_COLLECTION),
          (snapshot) => {
            const all = snapshot.docs.map((doc) => normalizeProject(doc.id, doc.data()));

            const sorted = [...all].sort(
              (a, b) =>
                (b.priority ?? 0) - (a.priority ?? 0) ||
                (b.createdAt ?? 0) - (a.createdAt ?? 0) ||
                a.id.localeCompare(b.id)
            );
            setProjects(adminMode ? sorted : sorted.filter(p => p.disabled !== true));
            setLoading(false);
            setError(null);
          },
          (err) => {
            console.error("Error fetching projects from Firebase:", err);
            console.log('Falling back to local project data');
            // Fallback to local data on Firebase error
            const localProjects: Project[] = initialProjects.map((project, index) => ({
              id: `fallback-${index}`,
              ...project
            }));
            setProjects(adminMode ? localProjects : localProjects.filter(p => !p.disabled));
            setLoading(false);
            setError(null);
          }
        );
      } catch (err) {
        console.error("Failed to open the Firestore listener:", err);
        const localProjects: Project[] = initialProjects.map((project, index) => ({
          id: `fallback-${index}`,
          ...project
        }));
        setProjects(adminMode ? localProjects : localProjects.filter(p => !p.disabled));
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [adminMode]);

  const featured = useMemo(() => 
    projects.filter(project => project.featured && !project.disabled)
  , [projects]);

  const others = useMemo(() => 
    projects.filter(project => !project.featured && !project.disabled)
  , [projects]);

  return {
    projects,
    featured,
    others,
    loading,
    error
  };
}