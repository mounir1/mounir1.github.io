import type { TestimonialInput } from "@/hooks/useTestimonials";
import { SITE_URL } from "@/lib/page-meta";

/**
 * Testimonials sent by clients from the unlisted /testimonial page. They land
 * in `testimonial_submissions` as "pending" (create-only for the public, see
 * firestore.rules) and reach the public `testimonials` collection only when
 * the owner approves them in Admin → Testimonials.
 */
export const SUBMISSIONS_COLLECTION = "testimonial_submissions";

export type SubmissionStatus = "pending" | "approved" | "rejected";

/** Size limits. Keep in sync with isValidTestimonialSubmission in firestore.rules. */
export const LIMITS = {
  name: 100,
  role: 100,
  company: 120,
  url: 300,
  project: 120,
  contentMin: 40,
  contentMax: 1200,
} as const;

export const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;

/** The document a visitor may create. */
export interface TestimonialSubmissionInput {
  name: string;
  role: string;
  company?: string;
  url?: string;
  project?: string;
  projectSlug?: string;
  rating?: number;
  content: string;
  consent: true;
  status: "pending";
  createdAt: number;
}

export interface TestimonialSubmission extends Omit<TestimonialSubmissionInput, "status" | "consent"> {
  id: string;
  consent: boolean;
  status: SubmissionStatus;
  reviewedAt?: number;
  testimonialId?: string;
}

export interface TestimonialFormState {
  name: string;
  role: string;
  company: string;
  url: string;
  project: string;
  rating: number; // 0 = no rating
  content: string;
  consent: boolean;
  /** Honeypot: hidden from people, filled by naive bots. */
  website: string;
}

export const EMPTY_TESTIMONIAL_FORM: TestimonialFormState = {
  name: "",
  role: "",
  company: "",
  url: "",
  project: "",
  rating: 0,
  content: "",
  consent: false,
  website: "",
};

export type TestimonialField = "name" | "role" | "url" | "content" | "consent";

/** Field order on screen: the first invalid one receives focus on submit. */
export const TESTIMONIAL_FIELD_ORDER: TestimonialField[] = ["name", "role", "url", "content", "consent"];

export const TESTIMONIAL_FIELD_IDS: Record<TestimonialField, string> = {
  name: "tf-name",
  role: "tf-role",
  url: "tf-url",
  content: "tf-content",
  consent: "tf-consent",
};

export const TESTIMONIAL_FIELD_LABELS: Record<TestimonialField, string> = {
  name: "Your name",
  role: "Your role",
  url: "LinkedIn or website",
  content: "Testimonial",
  consent: "Permission to publish",
};

const HTTP_URL = /^https?:\/\/[^\s/$.?#][^\s]*$/i;

/** "linkedin.com/in/x" → "https://linkedin.com/in/x"; empty stays empty. */
export function normalizeUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
}

export function validateTestimonial(f: TestimonialFormState): Partial<Record<TestimonialField, string>> {
  const errors: Partial<Record<TestimonialField, string>> = {};
  const name = f.name.trim();
  const role = f.role.trim();
  const content = f.content.trim();
  const url = normalizeUrl(f.url);
  if (!name) errors.name = "Enter your name.";
  else if (name.length > LIMITS.name) errors.name = `Use at most ${LIMITS.name} characters.`;
  if (!role) errors.role = "Enter your role, for example “CTO” or “Product owner”.";
  else if (role.length > LIMITS.role) errors.role = `Use at most ${LIMITS.role} characters.`;
  if (url && (!HTTP_URL.test(url) || url.length > LIMITS.url)) errors.url = "Enter a web address like https://linkedin.com/in/your-name.";
  if (!content) errors.content = "Write a few sentences about working together.";
  else if (content.length < LIMITS.contentMin)
    errors.content = `Write at least ${LIMITS.contentMin} characters (${LIMITS.contentMin - content.length} more).`;
  else if (content.length > LIMITS.contentMax) errors.content = `Keep it under ${LIMITS.contentMax} characters.`;
  if (!f.consent) errors.consent = "Tick the box so your testimonial can be published.";
  return errors;
}

export function firstInvalidTestimonialField(errors: Partial<Record<TestimonialField, string>>): TestimonialField | undefined {
  return TESTIMONIAL_FIELD_ORDER.find((k) => errors[k]);
}

const opt = (v: string, max: number) => {
  const t = v.trim();
  return t ? t.slice(0, max) : undefined;
};

/** The Firestore document for a valid form. Empty optional fields are left out. */
export function buildSubmission(f: TestimonialFormState, projectSlug?: string, now = Date.now()): TestimonialSubmissionInput {
  const rating = Number.isInteger(f.rating) && f.rating >= 1 && f.rating <= 5 ? f.rating : undefined;
  const doc: TestimonialSubmissionInput = {
    name: f.name.trim().slice(0, LIMITS.name),
    role: f.role.trim().slice(0, LIMITS.role),
    content: f.content.trim().slice(0, LIMITS.contentMax),
    consent: true,
    status: "pending",
    createdAt: now,
  };
  const company = opt(f.company, LIMITS.company);
  const url = opt(normalizeUrl(f.url), LIMITS.url);
  const project = opt(f.project, LIMITS.project);
  if (company) doc.company = company;
  if (url) doc.url = url;
  if (project) doc.project = project;
  if (projectSlug && SLUG_PATTERN.test(projectSlug)) doc.projectSlug = projectSlug;
  if (rating) doc.rating = rating;
  return doc;
}

const isLinkedIn = (url: string) => {
  try {
    return /(^|\.)linkedin\.com$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
};

/** The public testimonial an approved submission becomes (hidden flags off, not featured). */
export function submissionToTestimonial(s: Pick<TestimonialSubmission, "name" | "role" | "company" | "url" | "project" | "projectSlug" | "rating" | "content" | "createdAt">): TestimonialInput {
  const url = s.url ?? "";
  return {
    author: s.name,
    role: s.role,
    company: s.company ?? "",
    companyUrl: url && !isLinkedIn(url) ? url : "",
    avatar: "",
    linkedin: url && isLinkedIn(url) ? url : "",
    content: s.content,
    rating: s.rating ?? 0,
    projectName: s.project ?? "",
    projectId: s.projectSlug ?? "",
    experienceId: "",
    date: new Date(s.createdAt || Date.now()).toISOString().slice(0, 10),
    source: "direct",
    sourceUrl: "",
    verified: false,
    featured: false,
    disabled: false,
    priority: 50,
  };
}

/** The link the owner sends to a client, optionally about one project. */
export function testimonialRequestLink(projectSlug?: string, origin = SITE_URL): string {
  // Trailing slash: GitHub Pages serves dist/testimonial/index.html there
  // without a redirect hop.
  const base = `${origin.replace(/\/$/, "")}/testimonial/`;
  return projectSlug && SLUG_PATTERN.test(projectSlug) ? `${base}?project=${projectSlug}` : base;
}
