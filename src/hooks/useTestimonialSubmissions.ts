import { useEffect, useState } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { sanitizeDoc } from "@/utils/firestore-write";
import { asNumber, asString } from "@/lib/doc-shape";
import { notifyOwner } from "@/lib/notify";
import { TESTIMONIALS_COLLECTION } from "@/hooks/useTestimonials";
import {
  SUBMISSIONS_COLLECTION,
  submissionToTestimonial,
  type SubmissionStatus,
  type TestimonialSubmission,
  type TestimonialSubmissionInput,
} from "@/lib/testimonial-submission";

/**
 * Public write from /testimonial. Resolves to the new document id. The
 * Telegram ping is best effort and never delays or fails the submit.
 */
export async function submitTestimonial(doc: TestimonialSubmissionInput): Promise<string | undefined> {
  if (!isFirebaseEnabled) return undefined;
  const [{ addDoc, collection }, db] = await loadFirestore();
  const id = (await addDoc(collection(db, SUBMISSIONS_COLLECTION), sanitizeDoc(doc))).id;
  void notifyOwner({
    kind: "testimonial",
    id,
    name: doc.name,
    role: doc.role,
    company: doc.company,
    project: doc.project,
    rating: doc.rating,
    message: doc.content,
  });
  return id;
}

const STATUSES: SubmissionStatus[] = ["pending", "approved", "rejected"];

export function normalizeSubmission(id: string, data: Record<string, unknown>): TestimonialSubmission {
  const status = STATUSES.includes(data.status as SubmissionStatus) ? (data.status as SubmissionStatus) : "pending";
  const opt = (v: unknown) => asString(v) || undefined;
  const rating = asNumber(data.rating);
  return {
    id,
    name: asString(data.name),
    role: asString(data.role),
    company: opt(data.company),
    url: opt(data.url),
    project: opt(data.project),
    projectSlug: opt(data.projectSlug),
    rating: rating >= 1 && rating <= 5 ? rating : undefined,
    content: asString(data.content),
    consent: data.consent === true,
    status,
    createdAt: asNumber(data.createdAt),
    reviewedAt: asNumber(data.reviewedAt) || undefined,
    testimonialId: opt(data.testimonialId),
  };
}

/** Editable parts of a submission, changed by the owner before approving. */
export type SubmissionEdits = Partial<Pick<TestimonialSubmission, "name" | "role" | "company" | "url" | "project" | "rating" | "content">>;

/** Owner only: the moderation queue, newest first. */
export function useTestimonialSubmissions() {
  const [submissions, setSubmissions] = useState<TestimonialSubmission[]>([]);
  const [loading, setLoading] = useState(isFirebaseEnabled);

  useEffect(() => {
    if (!isFirebaseEnabled) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      try {
        const [{ collection, onSnapshot }, db] = await loadFirestore();
        if (cancelled) return;
        unsub = onSnapshot(
          collection(db, SUBMISSIONS_COLLECTION),
          (snap) => {
            const all = snap.docs.map((d) => normalizeSubmission(d.id, d.data() as Record<string, unknown>));
            setSubmissions(all.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id)));
            setLoading(false);
          },
          // Rules not deployed yet (permission-denied) → an empty queue, not a crash.
          () => setLoading(false),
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

  /** Publishes the submission (with the owner's edits) and marks it approved. Returns the testimonial id. */
  const approve = async (sub: TestimonialSubmission, edits: SubmissionEdits = {}): Promise<string> => {
    const [{ addDoc, updateDoc, collection, doc }, db] = await loadFirestore();
    const now = Date.now();
    const merged = { ...sub, ...edits };
    const ref = await addDoc(
      collection(db, TESTIMONIALS_COLLECTION),
      sanitizeDoc({ ...submissionToTestimonial(merged), submissionId: sub.id, createdAt: now, updatedAt: now }),
    );
    await updateDoc(doc(db, SUBMISSIONS_COLLECTION, sub.id), sanitizeDoc({ status: "approved", reviewedAt: now, testimonialId: ref.id }));
    return ref.id;
  };

  const setStatus = async (id: string, status: SubmissionStatus) => {
    const [{ updateDoc, doc }, db] = await loadFirestore();
    await updateDoc(doc(db, SUBMISSIONS_COLLECTION, id), { status, reviewedAt: Date.now() });
  };

  return {
    submissions,
    pending: submissions.filter((s) => s.status === "pending"),
    loading,
    approve,
    reject: (id: string) => setStatus(id, "rejected"),
    reopen: (id: string) => setStatus(id, "pending"),
  };
}
