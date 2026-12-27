import { describe, expect, it } from "vitest";
import {
  EMPTY_TESTIMONIAL_FORM,
  buildSubmission,
  firstInvalidTestimonialField,
  normalizeUrl,
  submissionToTestimonial,
  testimonialRequestLink,
  validateTestimonial,
  type TestimonialFormState,
} from "./testimonial-submission";

const TEXT = "Mounir rebuilt our checkout in three weeks and it has been rock solid since.";
const ok: TestimonialFormState = { ...EMPTY_TESTIMONIAL_FORM, name: "Ada", role: "CTO", content: TEXT, consent: true };

describe("validateTestimonial", () => {
  it("accepts a complete form", () => {
    expect(validateTestimonial(ok)).toEqual({});
  });

  it("flags every required field on an empty form, in screen order", () => {
    const e = validateTestimonial(EMPTY_TESTIMONIAL_FORM);
    expect(Object.keys(e).sort()).toEqual(["consent", "content", "name", "role"]);
    expect(firstInvalidTestimonialField(e)).toBe("name");
  });

  it("counts the characters still needed and caps the length", () => {
    expect(validateTestimonial({ ...ok, content: "Too short, sorry." }).content).toMatch(/at least 40 characters \(23 more\)/);
    expect(validateTestimonial({ ...ok, content: "  " + "x".repeat(39) + "  " }).content).toMatch(/1 more/);
    expect(validateTestimonial({ ...ok, content: "x".repeat(1201) }).content).toMatch(/under 1200/);
    expect(validateTestimonial({ ...ok, content: "x".repeat(1200) }).content).toBeUndefined();
  });

  it("accepts bare domains, rejects non-web schemes", () => {
    expect(validateTestimonial({ ...ok, url: "linkedin.com/in/ada" }).url).toBeUndefined();
    expect(validateTestimonial({ ...ok, url: "javascript:alert(1)" }).url).toMatch(/web address/);
    expect(validateTestimonial({ ...ok, url: "https://exa mple.com" }).url).toMatch(/web address/);
    expect(normalizeUrl(" example.com ")).toBe("https://example.com");
    expect(normalizeUrl("http://x.io")).toBe("http://x.io");
    expect(normalizeUrl("")).toBe("");
  });

  it("requires consent", () => {
    expect(validateTestimonial({ ...ok, consent: false }).consent).toMatch(/published/);
  });
});

describe("buildSubmission", () => {
  it("trims, drops empty optionals and stamps pending", () => {
    const doc = buildSubmission({ ...ok, name: "  Ada ", company: "  ", url: "", rating: 0 }, undefined, 123);
    expect(doc).toEqual({ name: "Ada", role: "CTO", content: TEXT, consent: true, status: "pending", createdAt: 123 });
  });

  it("keeps valid optionals and a well-formed project slug only", () => {
    const doc = buildSubmission({ ...ok, company: "Engines", url: "linkedin.com/in/ada", project: "Checkout", rating: 4 }, "nava-pms", 1);
    expect(doc).toMatchObject({ company: "Engines", url: "https://linkedin.com/in/ada", project: "Checkout", projectSlug: "nava-pms", rating: 4 });
    expect(buildSubmission(ok, "Bad Slug!").projectSlug).toBeUndefined();
    expect(buildSubmission({ ...ok, rating: 7 }).rating).toBeUndefined();
  });
});

describe("submissionToTestimonial", () => {
  const sub = { name: "Ada", role: "CTO", content: TEXT, createdAt: Date.UTC(2026, 11, 20, 10) };

  it("maps a LinkedIn URL to linkedin and anything else to companyUrl", () => {
    expect(submissionToTestimonial({ ...sub, url: "https://www.linkedin.com/in/ada" })).toMatchObject({ linkedin: "https://www.linkedin.com/in/ada", companyUrl: "" });
    expect(submissionToTestimonial({ ...sub, url: "https://engines.example" })).toMatchObject({ linkedin: "", companyUrl: "https://engines.example" });
    expect(submissionToTestimonial({ ...sub, url: "https://linkedin.com.evil.example" }).linkedin).toBe("");
  });

  it("produces the public shape: visible, not featured, direct source, dated", () => {
    expect(submissionToTestimonial({ ...sub, company: "Engines", project: "Checkout", projectSlug: "nava-pms", rating: 5 })).toMatchObject({
      author: "Ada",
      role: "CTO",
      company: "Engines",
      content: TEXT,
      rating: 5,
      projectName: "Checkout",
      projectId: "nava-pms",
      source: "direct",
      date: "2026-12-20",
      featured: false,
      disabled: false,
      verified: false,
      priority: 50,
    });
    expect(submissionToTestimonial(sub).rating).toBe(0);
  });
});

describe("testimonialRequestLink", () => {
  it("builds the general and per-project links", () => {
    expect(testimonialRequestLink()).toBe("https://mounir1.github.io/testimonial/");
    expect(testimonialRequestLink("nava-pms")).toBe("https://mounir1.github.io/testimonial/?project=nava-pms");
    expect(testimonialRequestLink("nava-pms", "http://localhost:8080/")).toBe("http://localhost:8080/testimonial/?project=nava-pms");
    expect(testimonialRequestLink("<script>")).toBe("https://mounir1.github.io/testimonial/");
  });
});
