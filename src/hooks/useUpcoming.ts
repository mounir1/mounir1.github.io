import { useEffect, useState } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { sanitizeDoc } from "@/utils/firestore-write";
import { asMillis, asNumber, asString, asStringArray } from "@/lib/doc-shape";

export type UpcomingStatus = "idea" | "planned" | "in-development" | "beta" | "soon";

export interface UpcomingProject {
  id: string;
  title: string;
  description: string;
  status: UpcomingStatus;
  targetDate?: string;
  technologies: string[];
  category?: string;
  estimatedDuration?: string;
  publicVisible: boolean;
  priority: number;
  githubUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export type UpcomingProjectInput = Omit<UpcomingProject, "id" | "createdAt" | "updatedAt">;

export const UPCOMING_COLLECTION = "upcoming_projects";

export const DEFAULT_UPCOMING: UpcomingProject[] = [
  {
    id: "u1",
    title: "TechnoStationery Dashboard — AI-Powered Operations Hub",
    description:
      "Unified task management, real-time server monitoring, Telegram & Slack bot integrations, and AI-generated weekly/monthly operational reports. A single pane of glass for the TechnoStationery engineering and ops team.",
    status: "in-development",
    targetDate: "2025-Q3",
    technologies: [
      "React", "TypeScript", "Node.js", "Firebase",
      "Telegram Bot API", "Slack API", "OpenAI API",
      "Prometheus", "Grafana", "WebSocket", "Docker",
    ],
    category: "Operations & Monitoring",
    estimatedDuration: "6 months",
    publicVisible: true,
    priority: 100,
    githubUrl: "",
    createdAt: 1735689600000,
    updatedAt: 1746057600000,
  },
  {
    id: "u2",
    title: "mounirtms — TMS Modules v2 for Magento 2.4+",
    description:
      "Next-generation TMS modules for Magento 2.4+: expanded carrier integrations, GraphQL support, real-time tracking webhooks, and a new multi-carrier rate-shopping engine.",
    status: "planned",
    targetDate: "2025-Q4",
    technologies: [
      "PHP 8.2", "Magento 2.4+", "GraphQL", "MySQL",
      "Redis", "REST APIs", "Composer", "Docker",
    ],
    category: "E-commerce / Logistics",
    estimatedDuration: "4 months",
    publicVisible: true,
    priority: 90,
    githubUrl: "https://github.com/mounirtms",
    createdAt: 1735689600000,
    updatedAt: 1746057600000,
  },
  {
    id: "u3",
    title: "HoTech — DashBoss Mobile v2",
    description:
      "Major upgrade to the DashBoss hotel operations mobile dashboard: redesigned KPI widgets, push notifications for critical alerts, offline support, and integration with the new Otello GEM AI engine.",
    status: "planned",
    targetDate: "2026-Q1",
    technologies: [
      "React Native", "TypeScript", "Node.js",
      "Firebase", "WebSocket", "AI/ML", "REST APIs",
    ],
    category: "Hospitality Technology",
    estimatedDuration: "5 months",
    publicVisible: true,
    priority: 80,
    githubUrl: "",
    createdAt: 1735689600000,
    updatedAt: 1746057600000,
  },
  {
    id: "u4",
    title: "ETL Platform v2 — Real-Time Streaming Pipeline",
    description:
      "Evolution of the ETL platform to support real-time streaming, a visual no-code workflow builder, and a cloud-agnostic connector library with Apache Kafka integration.",
    status: "idea",
    targetDate: "2026-Q2",
    technologies: [
      "Node.js", "TypeScript", "Apache Kafka",
      "React", "PostgreSQL", "Docker", "Kubernetes", "AWS",
    ],
    category: "Data Engineering",
    estimatedDuration: "6 months",
    publicVisible: true,
    priority: 70,
    githubUrl: "",
    createdAt: 1735689600000,
    updatedAt: 1746057600000,
  },
];

const STATUSES: readonly UpcomingStatus[] = ["idea", "planned", "in-development", "beta", "soon"];

/**
 * A roadmap document coerced to the shape the section renders. A hand-edited
 * doc with `technologies: "React"` or a numeric `targetDate` used to throw
 * (`.slice().map`, `.trim`) and take the whole roadmap section down.
 */
export function normalizeUpcoming(id: string, raw: Record<string, unknown>): UpcomingProject {
  const optional = (key: string) => {
    const v = asString(raw[key]);
    return v ? { [key]: v } : {};
  };
  return {
    id,
    title: asString(raw.title),
    description: asString(raw.description),
    status: STATUSES.includes(raw.status as UpcomingStatus) ? (raw.status as UpcomingStatus) : "idea",
    technologies: asStringArray(raw.technologies),
    publicVisible: raw.publicVisible !== false,
    priority: asNumber(raw.priority),
    createdAt: asMillis(raw.createdAt),
    updatedAt: asMillis(raw.updatedAt),
    ...optional("targetDate"),
    ...optional("category"),
    ...optional("estimatedDuration"),
    ...optional("githubUrl"),
  };
}

export function useUpcoming() {
  // Local fallback resolved during lazy state init — no synchronous setState
  // in the effect (react-hooks/set-state-in-effect) and no empty-state flash.
  const [upcoming, setUpcoming] = useState<UpcomingProject[]>(() => {
    if (isFirebaseEnabled) return [];
    try {
      const stored = JSON.parse(localStorage.getItem("portfolio_upcoming") || "[]");
      return stored.length > 0 ? stored : DEFAULT_UPCOMING;
    } catch {
      return DEFAULT_UPCOMING;
    }
  });
  const [loading, setLoading] = useState(isFirebaseEnabled);

  useEffect(() => {
    // Local data already seeded via lazy init when Firebase is disabled
    if (!isFirebaseEnabled) {
      return;
    }

    let unsub: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const [{ collection, onSnapshot }, db] = await loadFirestore();
        if (cancelled) return;

        // Index-free by design — see useProjects for rationale (same silent
        // fallback-to-DEFAULT_UPCOMING failure mode with ids u1…uN).
        unsub = onSnapshot(
          collection(db, UPCOMING_COLLECTION),
          (snap) => {
            const all = snap.docs.map((d) => normalizeUpcoming(d.id, d.data()));
            const sorted = [...all].sort(
              (a, b) =>
                (b.priority ?? 0) - (a.priority ?? 0) || a.id.localeCompare(b.id)
            );
            setUpcoming(sorted.length > 0 ? sorted : DEFAULT_UPCOMING);
            setLoading(false);
          },
          () => {
            try {
              const stored = JSON.parse(localStorage.getItem("portfolio_upcoming") || "[]");
              setUpcoming(stored.length > 0 ? stored : DEFAULT_UPCOMING);
            } catch {
              setUpcoming([]);
            }
            setLoading(false);
          }
        );
      } catch {
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  /**
   * The UI falls back to DEFAULT_UPCOMING (ids u1…u4) while the Firestore
   * collection is empty — those docs don't exist, so mutating them directly
   * would throw "No document to update". Materialise all defaults (stable ids)
   * before the first mutation; no-op once the collection has docs.
   */
  const ensureSeeded = async () => {
    if (!isFirebaseEnabled) return;
    const [{ collection, doc: docRef, getDocs, setDoc }, db] = await loadFirestore();
    const snap = await getDocs(collection(db, UPCOMING_COLLECTION));
    if (!snap.empty) return;
    const now = Date.now();
    await Promise.all(
      DEFAULT_UPCOMING.map(({ id, ...data }) =>
        setDoc(docRef(db, UPCOMING_COLLECTION, id), sanitizeDoc({ ...data, createdAt: now, updatedAt: now }))
      )
    );
  };

  const addUpcoming = async (data: UpcomingProjectInput) => {
    if (!isFirebaseEnabled) {
      const item: UpcomingProject = { ...data, id: Date.now().toString(), createdAt: Date.now(), updatedAt: Date.now() };
      const updated = [...upcoming, item];
      setUpcoming(updated);
      localStorage.setItem("portfolio_upcoming", JSON.stringify(updated));
      return;
    }
    const [{ addDoc, collection }, db] = await loadFirestore();
    await ensureSeeded();
    await addDoc(collection(db, UPCOMING_COLLECTION), sanitizeDoc({
      ...data,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }));
  };

  const updateUpcoming = async (id: string, data: Partial<UpcomingProjectInput>) => {
    if (!isFirebaseEnabled) {
      const updated = upcoming.map((u) => u.id === id ? { ...u, ...data, updatedAt: Date.now() } : u);
      setUpcoming(updated);
      localStorage.setItem("portfolio_upcoming", JSON.stringify(updated));
      return;
    }
    const [{ setDoc, doc: docRef }, db] = await loadFirestore();
    await ensureSeeded();
    // setDoc+merge is an upsert — never throws "No document to update".
    await setDoc(docRef(db, UPCOMING_COLLECTION, id), sanitizeDoc({ ...data, updatedAt: Date.now() }), { merge: true });
  };

  const deleteUpcoming = async (id: string) => {
    if (!isFirebaseEnabled) {
      const updated = upcoming.filter((u) => u.id !== id);
      setUpcoming(updated);
      localStorage.setItem("portfolio_upcoming", JSON.stringify(updated));
      return;
    }
    const [{ deleteDoc, doc: docRef }, db] = await loadFirestore();
    await ensureSeeded();
    await deleteDoc(docRef(db, UPCOMING_COLLECTION, id));
  };

  return { upcoming, loading, addUpcoming, updateUpcoming, deleteUpcoming };
}
