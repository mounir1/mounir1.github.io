// @vitest-environment node
/**
 * Firestore security rules, tested against the real rules engine.
 * Runs only inside the emulator: `npm run test:rules`
 * (firebase emulators:exec sets FIRESTORE_EMULATOR_HOST). Skipped otherwise.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { OWNER_EMAIL } from "../../src/lib/owner";

const enabled = !!process.env.FIRESTORE_EMULATOR_HOST;
let env: RulesTestEnvironment;

const owner = () => env.authenticatedContext("owner", { email: OWNER_EMAIL, email_verified: true }).firestore();
const unverified = () => env.authenticatedContext("fake", { email: OWNER_EMAIL, email_verified: false }).firestore();
const stranger = () => env.authenticatedContext("x", { email: "someone@example.com", email_verified: true }).firestore();
const visitor = () => env.unauthenticatedContext().firestore();

const message = (extra: Record<string, unknown> = {}) => ({
  name: "Ada",
  email: "ada@example.com",
  subject: "Hello",
  message: "Hi there",
  type: "general",
  status: "unread",
  createdAt: Date.now(),
  ...extra,
});
const inDays = (d: number) => Date.now() + d * 86400000;

describe.skipIf(!enabled)("firestore.rules (emulator)", () => {
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: "demo-portfolio-rules",
      firestore: { rules: readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8") },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env?.cleanup());

  describe("owner identity", () => {
    it("lets only the verified owner write content", async () => {
      await assertSucceeds(setDoc(doc(owner(), "projects/p1"), { title: "A" }));
      await assertFails(setDoc(doc(unverified(), "projects/p2"), { title: "B" }));
      await assertFails(setDoc(doc(stranger(), "projects/p3"), { title: "C" }));
      await assertFails(setDoc(doc(visitor(), "projects/p4"), { title: "D" }));
    });
    it("keeps content public to read", async () => {
      await assertSucceeds(getDocs(collection(visitor(), "projects")));
      await assertSucceeds(getDoc(doc(visitor(), "settings/site")));
    });
  });

  describe("contact messages", () => {
    it("accepts a well-formed message from a visitor", async () => {
      await assertSucceeds(addDoc(collection(visitor(), "contact_messages"), message()));
    });
    it("rejects unknown fields, bad emails and forged status", async () => {
      await assertFails(addDoc(collection(visitor(), "contact_messages"), message({ admin: true })));
      await assertFails(addDoc(collection(visitor(), "contact_messages"), message({ email: "nope" })));
      await assertFails(addDoc(collection(visitor(), "contact_messages"), message({ status: "read" })));
    });
    it("keeps the inbox private", async () => {
      await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "contact_messages/m1"), message()));
      await assertFails(getDoc(doc(visitor(), "contact_messages/m1")));
      await assertFails(getDoc(doc(unverified(), "contact_messages/m1")));
      await assertFails(updateDoc(doc(stranger(), "contact_messages/m1"), { status: "read" }));
      await assertSucceeds(getDoc(doc(owner(), "contact_messages/m1")));
    });
  });

  describe("appointments", () => {
    const appt = (over: Record<string, unknown> = {}) => ({
      start: inDays(3),
      durationMinutes: 30,
      timezone: "Europe/Paris",
      mode: "video",
      status: "requested",
      ...over,
    });
    it("accepts a valid call request", async () => {
      await assertSucceeds(addDoc(collection(visitor(), "contact_messages"), message({ type: "meeting", appointment: appt() })));
    });
    it("rejects past, too-far, odd-length, pre-confirmed or mistyped requests", async () => {
      const add = (a: Record<string, unknown>, type = "meeting") =>
        addDoc(collection(visitor(), "contact_messages"), message({ type, appointment: a }));
      await assertFails(add(appt({ start: inDays(-1) })));
      await assertFails(add(appt({ start: inDays(61) })));
      await assertFails(add(appt({ durationMinutes: 90 })));
      await assertFails(add(appt({ status: "confirmed" })));
      await assertFails(add(appt({ meetingUrl: "https://evil.example" })));
      await assertFails(add(appt(), "general"));
    });
  });

  describe("testimonial submissions", () => {
    const sub = (extra: Record<string, unknown> = {}) => ({
      name: "Ada Lovelace",
      role: "CTO",
      company: "Analytical Engines",
      url: "https://linkedin.com/in/ada",
      project: "Store migration",
      projectSlug: "nava-pms",
      rating: 5,
      content: "Mounir rebuilt our checkout in three weeks and it has been rock solid since.",
      consent: true,
      status: "pending",
      createdAt: Date.now(),
      ...extra,
    });
    const add = (data: Record<string, unknown>) => addDoc(collection(visitor(), "testimonial_submissions"), data);
    const without = (key: string) => {
      const d: Record<string, unknown> = sub();
      delete d[key];
      return d;
    };

    it("accepts a complete submission and a minimal one from a visitor", async () => {
      await assertSucceeds(add(sub()));
      const minimal = sub();
      for (const k of ["company", "url", "project", "projectSlug", "rating"]) delete (minimal as Record<string, unknown>)[k];
      await assertSucceeds(add(minimal));
    });
    it("requires name, role, content, consent, status and createdAt", async () => {
      for (const k of ["name", "role", "content", "consent", "status", "createdAt"]) await assertFails(add(without(k)));
    });
    it("rejects unknown fields, forged status and missing consent", async () => {
      await assertFails(add(sub({ featured: true })));
      await assertFails(add(sub({ status: "approved" })));
      await assertFails(add(sub({ consent: false })));
      await assertFails(add(sub({ createdAt: "now" })));
    });
    it("enforces sizes, URL scheme, slug shape and rating range", async () => {
      await assertFails(add(sub({ content: "Too short." })));
      await assertFails(add(sub({ content: "x".repeat(1201) })));
      await assertSucceeds(add(sub({ content: "x".repeat(1200) })));
      await assertFails(add(sub({ name: "" })));
      await assertFails(add(sub({ name: "x".repeat(101) })));
      await assertFails(add(sub({ role: "x".repeat(101) })));
      await assertFails(add(sub({ company: "x".repeat(121) })));
      await assertFails(add(sub({ project: "x".repeat(121) })));
      await assertFails(add(sub({ url: "javascript:alert(1)" })));
      await assertFails(add(sub({ url: `https://${"x".repeat(300)}` })));
      await assertFails(add(sub({ projectSlug: "Bad Slug" })));
      await assertFails(add(sub({ rating: 0 })));
      await assertFails(add(sub({ rating: 6 })));
      await assertFails(add(sub({ rating: 4.5 })));
    });
    it("keeps submissions private and owner-moderated", async () => {
      await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "testimonial_submissions/s1"), sub()));
      await assertFails(getDoc(doc(visitor(), "testimonial_submissions/s1")));
      await assertFails(getDocs(collection(visitor(), "testimonial_submissions")));
      await assertFails(getDoc(doc(unverified(), "testimonial_submissions/s1")));
      await assertFails(updateDoc(doc(visitor(), "testimonial_submissions/s1"), { status: "approved" }));
      await assertFails(updateDoc(doc(stranger(), "testimonial_submissions/s1"), { status: "approved" }));
      await assertFails(deleteDoc(doc(visitor(), "testimonial_submissions/s1")));
      await assertSucceeds(getDocs(collection(owner(), "testimonial_submissions")));
      await assertSucceeds(updateDoc(doc(owner(), "testimonial_submissions/s1"), { status: "approved", reviewedAt: Date.now(), testimonialId: "t1" }));
      await assertSucceeds(deleteDoc(doc(owner(), "testimonial_submissions/s1")));
    });
    it("lets the owner restore any shape from Trash, but visitors cannot set ids to overwrite", async () => {
      await assertSucceeds(setDoc(doc(owner(), "testimonial_submissions/s2"), sub({ status: "rejected", reviewedAt: 1 })));
      await assertFails(setDoc(doc(visitor(), "testimonial_submissions/s2"), sub()));
    });
  });

  describe("busy slots", () => {
    it("is public to read and owner-only to write, with no extra fields", async () => {
      await assertSucceeds(getDocs(collection(visitor(), "busy_slots")));
      await assertSucceeds(setDoc(doc(owner(), "busy_slots/m1"), { start: inDays(2), durationMinutes: 30 }));
      await assertFails(setDoc(doc(owner(), "busy_slots/m2"), { start: inDays(2), durationMinutes: 30, name: "Ada" }));
      await assertFails(setDoc(doc(visitor(), "busy_slots/m3"), { start: inDays(2), durationMinutes: 30 }));
      await assertSucceeds(deleteDoc(doc(owner(), "busy_slots/m1")));
    });
  });

  describe("blog posts", () => {
    const post = (extra: Record<string, unknown> = {}) => ({ title: "Hello", slug: "hello", published: true, content: "x", ...extra });
    it("shows visitors published posts only and keeps drafts private", async () => {
      await assertSucceeds(setDoc(doc(owner(), "posts/p1"), post()));
      await assertSucceeds(setDoc(doc(owner(), "posts/p2"), post({ slug: "draft", published: false })));
      const { query, where } = await import("firebase/firestore");
      await assertSucceeds(getDocs(query(collection(visitor(), "posts"), where("published", "==", true))));
      await assertFails(getDocs(collection(visitor(), "posts")));
      await assertSucceeds(getDoc(doc(visitor(), "posts/p1")));
      await assertFails(getDoc(doc(visitor(), "posts/p2")));
      await assertSucceeds(getDocs(collection(owner(), "posts")));
    });
    it("lets only the owner write, with a valid slug", async () => {
      await assertFails(setDoc(doc(visitor(), "posts/p3"), post()));
      await assertFails(setDoc(doc(owner(), "posts/p4"), post({ slug: "Bad Slug!" })));
      await assertFails(setDoc(doc(owner(), "posts/p5"), post({ published: "yes" })));
    });
  });

  describe("admin collections", () => {
    it("hides trash and the activity log from everyone but the owner", async () => {
      for (const name of ["admin_trash", "admin_events"]) {
        await assertFails(getDocs(collection(visitor(), name)));
        await assertFails(getDocs(collection(unverified(), name)));
        await assertSucceeds(getDocs(collection(owner(), name)));
      }
      await assertSucceeds(addDoc(collection(owner(), "admin_events"), { type: "content.deleted", summary: "x", at: Date.now() }));
      await assertFails(addDoc(collection(stranger(), "admin_events"), { type: "content.deleted", summary: "x", at: 1 }));
    });
    it("denies anything not listed", async () => {
      await assertFails(setDoc(doc(owner(), "random/x"), { a: 1 }));
      await assertFails(getDoc(doc(visitor(), "random/x")));
    });
  });
});
