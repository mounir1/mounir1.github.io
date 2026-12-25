import { useState, useEffect } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { initialExperience } from "@/data/initial-experience";
import { asNumber, asString, asStringArray } from "@/lib/doc-shape";

export interface Experience {
  id: string;
  title: string;
  company: string;
  companyUrl?: string;
  companyLogo?: string;
  location: string;
  type: "full-time" | "part-time" | "contract" | "freelance" | "internship" | "consulting";
  startDate: string;
  endDate?: string;
  current: boolean;
  description: string;
  achievements: string[];
  technologies: string[];
  projects?: string[];
  skills: string[];
  responsibilities: string[];
  featured: boolean;
  disabled: boolean;
  priority: number;
  icon?: string;
  createdAt: number;
  updatedAt: number;
}

export type ExperienceInput = Omit<Experience, "id">;

export const EXPERIENCE_COLLECTION = "experiences";

/**
 * An experience document with the fields the timeline calls string/array
 * methods on coerced to their expected types; everything else kept as stored.
 * A hand-edited doc with no `company` threw in `company.charAt(0)` and a
 * single-string `technologies` in `.map`, taking the section down.
 */
export function normalizeExperience(id: string, raw: Record<string, unknown>): Experience {
  return {
    ...(raw as Partial<Experience>),
    id,
    title: asString(raw.title),
    company: asString(raw.company),
    location: asString(raw.location),
    description: asString(raw.description),
    startDate: asString(raw.startDate),
    ...(raw.endDate !== undefined ? { endDate: asString(raw.endDate) } : {}),
    current: raw.current === true,
    achievements: asStringArray(raw.achievements),
    technologies: asStringArray(raw.technologies),
    skills: asStringArray(raw.skills),
    responsibilities: asStringArray(raw.responsibilities),
    featured: raw.featured === true,
    disabled: raw.disabled === true,
    priority: asNumber(raw.priority),
  } as Experience;
}

export const DEFAULT_EXPERIENCE: ExperienceInput = {
  title: "",
  company: "",
  companyUrl: "",
  companyLogo: "",
  location: "",
  type: "full-time",
  startDate: "",
  endDate: "",
  current: false,
  description: "",
  achievements: [],
  technologies: [],
  projects: [],
  skills: [],
  responsibilities: [],
  featured: false,
  disabled: false,
  priority: 50,
  icon: "",
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

/**
 * @param adminMode - When true, fetches ALL experiences including disabled ones.
 *                    Use in admin panels. Default: false (public view).
 */
export function useExperience(adminMode = false) {
  // Local fallback is resolved during lazy state init — no synchronous
  // setState inside the effect (react-hooks/set-state-in-effect) and no
  // empty-state flash when Firebase is disabled.
  const [experiences, setExperiences] = useState<Experience[]>(() =>
    !isFirebaseEnabled
      ? initialExperience.map((exp, index) => ({ id: `local-exp-${index}`, ...exp }))
      : []
  );
  const [loading, setLoading] = useState(isFirebaseEnabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Local data already seeded via lazy init when Firebase is disabled
    if (!isFirebaseEnabled) {
      console.log("Using local experience data — Firebase disabled in development");
      return;
    }

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const [{ collection, onSnapshot }, db] = await loadFirestore();
        if (cancelled) return;

        // Index-free by design: this collection's composite index was never
        // deployed, so a server-side where+orderBy fails ("query requires an
        // index") and silently falls back to local data with phantom ids.
        // Fetch everything (single-field auto-index) and sort/filter client-side.
        unsubscribe = onSnapshot(
          collection(db, EXPERIENCE_COLLECTION),
          (snapshot) => {
            const all = snapshot.docs.map((doc) => normalizeExperience(doc.id, doc.data()));

            const sorted = [...all].sort(
              (a, b) =>
                (b.priority ?? 0) - (a.priority ?? 0) ||
                String(b.startDate ?? "").localeCompare(String(a.startDate ?? "")) ||
                a.id.localeCompare(b.id)
            );
            setExperiences(
              adminMode ? sorted : sorted.filter((e) => e.disabled !== true)
            );
            setLoading(false);
            setError(null);
          },
          (err) => {
            console.error("Error fetching experience from Firebase:", err);
            console.log("Falling back to local experience data");
            const localExperience: Experience[] = initialExperience.map((exp, index) => ({
              id: `fallback-exp-${index}`,
              ...exp,
            }));
            setExperiences(localExperience);
            setLoading(false);
            setError(null);
          }
        );
      } catch (err) {
        console.error("Failed to open the experience listener:", err);
        const localExperience: Experience[] = initialExperience.map((exp, index) => ({
          id: `fallback-exp-${index}`,
          ...exp,
        }));
        setExperiences(localExperience);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [adminMode]);

  return { experiences, loading, error };
}
