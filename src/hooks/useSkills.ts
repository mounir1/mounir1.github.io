import { useState, useEffect, useMemo } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { initialSkills } from "@/data/initial-skills";
import { asNumber, asString } from "@/lib/doc-shape";

export type SkillCategory =
  | "Frontend Development"
  | "Backend Development"
  | "Database"
  | "Cloud & DevOps"
  | "Mobile Development"
  | "Machine Learning"
  | "Design"
  | "Project Management"
  | "Languages"
  | "Frameworks"
  | "Testing"
  | "Tools"
  | "ERP Solutions"
  | "Retail Solutions"
  | "E-commerce"
  | "Hospitality Solutions"
  | "LMS & Education"
  | "Other";

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  level: number; // 1-100
  yearsOfExperience: number;
  description?: string;
  certifications?: string[];
  projects?: string[];
  icon?: string;
  color?: string;
  /** For category === "Languages": a human-readable proficiency label (e.g. "native", "fluent"). */
  languageLevel?: string;
  /** Surfaces a "Trending" badge on the skill card. */
  trending?: boolean;
  featured: boolean;
  disabled: boolean;
  priority: number;
  createdAt: number;
  updatedAt: number;
}

export type SkillInput = Omit<Skill, "id">;

export const SKILLS_COLLECTION = "skills";

/**
 * A skill document with its display fields coerced (everything else kept as
 * stored). A numeric `languageLevel` threw in `.charAt()`, and a string
 * `level` reached the progress bar as text.
 */
export function normalizeSkill(id: string, raw: Record<string, unknown>): Skill {
  const languageLevel = asString(raw.languageLevel);
  const { languageLevel: _stored, ...rest } = raw;
  return {
    ...(rest as Partial<Skill>),
    ...(languageLevel ? { languageLevel } : {}),
    id,
    name: asString(raw.name),
    category: (asString(raw.category) || "Other") as SkillCategory,
    level: Math.min(100, Math.max(0, asNumber(raw.level))),
    yearsOfExperience: asNumber(raw.yearsOfExperience),
    featured: raw.featured === true,
    disabled: raw.disabled === true,
    priority: asNumber(raw.priority),
  } as Skill;
}

export function useSkills(adminMode = false) {
  // Local fallback resolved during lazy state init — no synchronous setState
  // in the effect (react-hooks/set-state-in-effect) and no empty-state flash.
  const [skills, setSkills] = useState<Skill[]>(() => {
    if (isFirebaseEnabled) return [];
    const localSkills: Skill[] = initialSkills.map((skill, index) => ({
      id: `local-skill-${index}`,
      ...skill,
    }));
    return adminMode ? localSkills : localSkills.filter((s) => !s.disabled);
  });
  const [loading, setLoading] = useState(isFirebaseEnabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Local data already seeded via lazy init when Firebase is disabled
    if (!isFirebaseEnabled) {
      console.log('Using local skills data - Firebase disabled in development');
      return;
    }

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const [{ collection, onSnapshot }, db] = await loadFirestore();
        if (cancelled) return;

        // Index-free by design — see useProjects for rationale.
        unsubscribe = onSnapshot(
          collection(db, SKILLS_COLLECTION),
          (snapshot) => {
            const all = snapshot.docs.map((doc) => normalizeSkill(doc.id, doc.data()));

            const sorted = [...all].sort(
              (a, b) =>
                (b.priority ?? 0) - (a.priority ?? 0) ||
                (b.level ?? 0) - (a.level ?? 0) ||
                a.id.localeCompare(b.id)
            );
            setSkills(adminMode ? sorted : sorted.filter(s => s.disabled !== true));
            setLoading(false);
            setError(null);
          },
          (err) => {
            console.error("Error fetching skills from Firebase:", err);
            console.log('Falling back to local skills data');
            // Fallback to local data on Firebase error
            const localSkills: Skill[] = initialSkills.map((skill, index) => ({
              id: `fallback-skill-${index}`,
              ...skill
            }));
            setSkills(adminMode ? localSkills : localSkills.filter(s => !s.disabled));
            setLoading(false);
            setError(null);
          }
        );
      } catch {
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [adminMode]);

  const skillsByCategory = useMemo(() => {
    const grouped = skills.reduce((acc, skill) => {
      if (!acc[skill.category]) {
        acc[skill.category] = [];
      }
      acc[skill.category].push(skill);
      return acc;
    }, {} as Record<SkillCategory, Skill[]>);

    // Sort skills within each category by level
    Object.keys(grouped).forEach(category => {
      grouped[category as SkillCategory].sort((a, b) => b.level - a.level);
    });

    return grouped;
  }, [skills]);

  const featuredSkills = useMemo(() => 
    skills.filter(skill => skill.featured && !skill.disabled)
  , [skills]);

  return {
    skills,
    skillsByCategory,
    featuredSkills,
    loading,
    error
  };
}