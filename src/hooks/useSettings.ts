import { useEffect, useState } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { stripUndefined } from "@/utils/firestore-write";

export { stripUndefined };

export type AvailabilityStatus = "available" | "limited" | "busy" | "unavailable";

export interface HeroStats {
  yearsExperience: number;
  projectsCompleted: number;
  usersServed: string;
  clientSatisfaction: string;
}

export interface SiteSettings {
  personalInfo: {
    name: string;
    title: string;
    bio: string;
    tagline?: string;
    email: string;
    phone?: string;
    location: string;
    profilePhoto?: string;
    resumeUrl?: string;
    availability: AvailabilityStatus;
    availabilityNote?: string;
    openToWork: boolean;
    remoteOnly: boolean;
    /** Extra typing-animation words shown in hero (title is always first) */
    typingWords?: string[];
    /** Text for the "Currently Building" floating card on the hero avatar */
    currentlyBuilding?: string;
    /** Number shown in the "Open Source" floating card (e.g. "15+") */
    openSourceModules?: string;
  };
  social: {
    linkedin?: string;
    github?: string;
    twitter?: string;
    youtube?: string;
    devto?: string;
    medium?: string;
    stackoverflow?: string;
  };
  heroStats: HeroStats;
  seo: {
    siteTitle: string;
    siteDescription: string;
    keywords: string[];
    twitterHandle?: string;
    googleAnalyticsId?: string;
  };
  features: {
    showBlog: boolean;
    showTestimonials: boolean;
    showServices: boolean;
    showEducation: boolean;
    showCertifications: boolean;
    showContactForm: boolean;
    showAvailabilityBanner: boolean;
    maintenanceMode: boolean;
    maintenanceMessage?: string;
  };
  updatedAt: number;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  personalInfo: {
    name: "Mounir Abderrahmani",
    title: "Senior Full-Stack Developer & Software Architect",
    bio: "Transforming complex business challenges into elegant digital solutions. Specialized in React, Node.js, and enterprise integrations with a proven track record of delivering scalable systems that drive measurable business growth.",
    tagline: "Building the future, one commit at a time.",
    email: "mounir.webdev@gmail.com",
    phone: "+213 674 09 48 55",
    location: "Algeria • Remote",
    profilePhoto: "/profile.webp",
    resumeUrl: "/Mounir_Abderrahmani_Resume.pdf",
    availability: "available",
    availabilityNote: "Open to remote contracts and full-time opportunities",
    openToWork: true,
    remoteOnly: false,
    typingWords: ["Full-Stack Developer", "Magento Expert", "ERP Integrator", "AI Solutions Builder"],
    currentlyBuilding: "Nava PMS",
    openSourceModules: "28+",
  },
  social: {
    linkedin: "https://linkedin.com/in/mounir1badi",
    github: "https://github.com/mounir1",
  },
  heroStats: {
    yearsExperience: 10,
    projectsCompleted: 30,
    usersServed: "",
    clientSatisfaction: "",
  },
  seo: {
    siteTitle: "Mounir Abderrahmani — Senior Full-Stack Developer",
    siteDescription: "Portfolio of Mounir Abderrahmani. 10+ years building enterprise solutions, web apps, and e-commerce platforms.",
    keywords: ["full-stack developer", "react developer", "node.js", "enterprise integration", "algeria"],
  },
  features: {
    showBlog: false,
    showTestimonials: true,
    showServices: false,
    showEducation: false,
    showCertifications: false,
    showContactForm: true,
    showAvailabilityBanner: true,
    maintenanceMode: false,
  },
  updatedAt: Date.now(),
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Recursively merge `override` into `base` so nested optional keys always fall
 * back to a default. Where the default has a value, a stored value of the
 * wrong kind falls back to it too: `personalInfo.name: null` (or a number, or
 * an object) in a hand-edited settings doc used to reach the eager navigation
 * and hero, whose `.split()` threw and replaced the whole site with the error
 * page. Numbers and booleans stored where text is expected are stringified.
 */
export function deepMerge(base: unknown, override: unknown): unknown {
  if (override === undefined || override === null) return base === undefined ? override : base;
  if (base !== undefined && base !== null) {
    if (Array.isArray(base) !== Array.isArray(override)) return base;
    if (isPlainObject(base) !== isPlainObject(override)) return base;
    if (typeof base === "string" && typeof override !== "string") {
      return typeof override === "number" || typeof override === "boolean" ? String(override) : base;
    }
  }
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    result[key] = deepMerge(base[key], value);
  }
  return result;
}

// stripUndefined is shared with every Firestore write path — see
// @/utils/firestore-write (re-exported above for existing imports/tests).

export function useSettings() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  // Defaults already available synchronously — only load when Firebase is on.
  const [loading, setLoading] = useState(isFirebaseEnabled);

  useEffect(() => {
    if (!isFirebaseEnabled) {
      return;
    }

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const [{ doc, onSnapshot }, db] = await loadFirestore();
        if (cancelled) return;
        unsubscribe = onSnapshot(
          doc(db, "settings", "site"),
          (snap) => {
            if (snap.exists()) {
              const merged = deepMerge(DEFAULT_SETTINGS, snap.data()) as SiteSettings;
              setSettings(merged);
            }
            setLoading(false);
          },
          () => setLoading(false),
        );
      } catch {
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const saveSettings = async (data: Partial<SiteSettings>) => {
    if (!isFirebaseEnabled) return;
    const merged: SiteSettings = {
      ...settings,
      ...data,
      updatedAt: Date.now(),
    };
    const [{ setDoc, doc: docRef }, db] = await loadFirestore();
    await setDoc(docRef(db, "settings", "site"), stripUndefined(merged) as Record<string, unknown>, { merge: true });
  };

  return { settings, loading, saveSettings };
}
