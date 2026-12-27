import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle, Loader2, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { markAppPainted } from "@/lib/app-painted";
import { setNoindex } from "@/lib/page-meta";
import { track } from "@/lib/track";
import { useProjects } from "@/hooks/useProjects";
import { projectSlug } from "@/lib/project-slug";
import { submitTestimonial } from "@/hooks/useTestimonialSubmissions";
import {
  EMPTY_TESTIMONIAL_FORM,
  LIMITS,
  SLUG_PATTERN,
  TESTIMONIAL_FIELD_IDS,
  TESTIMONIAL_FIELD_LABELS,
  TESTIMONIAL_FIELD_ORDER,
  buildSubmission,
  firstInvalidTestimonialField,
  validateTestimonial,
  type TestimonialField,
  type TestimonialFormState,
} from "@/lib/testimonial-submission";

const OWNER_EMAIL = "mounir.webdev@gmail.com";
const RATING_LABELS = ["", "1 star: poor", "2 stars: fair", "3 stars: good", "4 stars: very good", "5 stars: excellent"];

/**
 * Unlisted page the owner sends to clients (Admin → Testimonials → Copy
 * request link). Submissions wait in `testimonial_submissions` until approved.
 */
export default function TestimonialRequest() {
  const [params] = useSearchParams();
  const rawSlug = (params.get("project") ?? "").toLowerCase();
  const slug = SLUG_PATTERN.test(rawSlug) ? rawSlug : undefined;
  const { projects } = useProjects();
  const projectName = useMemo(() => {
    if (!slug) return "";
    const p = projects.find((x) => projectSlug(x.title) === slug);
    return p ? p.title.split(/\s+[—–]\s+/)[0] : "";
  }, [projects, slug]);

  const [form, setForm] = useState<TestimonialFormState>(EMPTY_TESTIMONIAL_FORM);
  const [projectTouched, setProjectTouched] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [attempted, setAttempted] = useState(false);
  const sentHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => markAppPainted(), []);
  useEffect(() => {
    const prev = document.title;
    document.title = "Share your feedback — Mounir Abderrahmani";
    const restoreRobots = setNoindex();
    return () => {
      document.title = prev;
      restoreRobots();
    };
  }, []);
  useEffect(() => {
    if (status === "sent") sentHeadingRef.current?.focus();
  }, [status]);

  // The ?project= prefill fills the field until the visitor edits it.
  const projectValue = projectTouched ? form.project : form.project || projectName;
  const values: TestimonialFormState = { ...form, project: projectValue };

  const errors = attempted ? validateTestimonial(values) : {};
  const invalidFields = TESTIMONIAL_FIELD_ORDER.filter((k) => errors[k]);

  function set<K extends keyof TestimonialFormState>(key: K, value: TestimonialFormState[K]) {
    setForm((p) => ({ ...p, [key]: value }));
  }

  function fieldA11y(field: TestimonialField, extra?: string) {
    const invalid = Boolean(errors[field]);
    const describedBy = [extra, invalid ? `${TESTIMONIAL_FIELD_IDS[field]}-error` : undefined].filter(Boolean).join(" ");
    return { "aria-invalid": invalid || undefined, "aria-describedby": describedBy || undefined };
  }

  function fieldError(field: TestimonialField) {
    const message = errors[field];
    if (!message) return null;
    return (
      <p id={`${TESTIMONIAL_FIELD_IDS[field]}-error`} className="text-xs font-medium text-red-600 dark:text-red-400">
        {message}
      </p>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "sending") return;
    const first = firstInvalidTestimonialField(validateTestimonial(values));
    if (first) {
      setAttempted(true);
      document.getElementById(TESTIMONIAL_FIELD_IDS[first])?.focus();
      return;
    }
    if (form.website) {
      // Bot filled the honeypot: pretend success, store nothing.
      setStatus("sent");
      return;
    }
    setStatus("sending");
    try {
      await submitTestimonial(buildSubmission(values, slug));
      track("testimonial_submit", { project: slug, rating: values.rating || undefined });
      setStatus("sent");
      setForm(EMPTY_TESTIMONIAL_FORM);
      setAttempted(false);
    } catch (err) {
      console.error("Failed to send testimonial:", err);
      setStatus("error");
    }
  }

  const contentLength = values.content.trim().length;
  const required = <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span>;

  return (
    <main className="min-h-screen bg-gradient-to-br from-card/20 via-background to-card/30 px-6 py-12 text-foreground">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          className="inline-flex min-h-6 items-center gap-2 text-sm text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mounir Abderrahmani
        </Link>

        {status === "sent" ? (
          <div role="status" className="mt-10 flex flex-col items-center space-y-5 rounded-2xl border border-green-500/20 bg-green-500/5 px-6 py-16 text-center">
            <div className="rounded-full bg-green-500/10 p-4">
              <CheckCircle aria-hidden="true" className="h-10 w-10 text-green-600" />
            </div>
            <h1 ref={sentHeadingRef} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
              Thank you!
            </h1>
            <p className="max-w-md text-muted-foreground">
              Your testimonial has been received. I review each one before it appears on the site, and I may tidy typos.
            </p>
            <Button asChild variant="outline">
              <Link to="/">Back to the portfolio</Link>
            </Button>
          </div>
        ) : (
          <>
            <header className="mt-8 space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Testimonial</p>
              <h1 className="text-3xl font-bold tracking-tight">How was working together?</h1>
              <p className="text-muted-foreground">
                A few honest sentences help future clients decide. It takes about two minutes, and nothing is published until I've
                reviewed it.
              </p>
              {projectName && (
                <p className="text-sm">
                  About: <span className="font-medium">{projectName}</span>
                </p>
              )}
            </header>

            <form
              onSubmit={handleSubmit}
              noValidate
              aria-describedby="tf-required-note"
              className="relative mt-8 space-y-5 rounded-2xl border border-border/60 bg-card/60 p-6 shadow-medium md:p-8"
            >
              <p id="tf-required-note" className="text-xs text-muted-foreground">
                Fields marked {required}
                <span className="sr-only">with an asterisk</span> are required.
              </p>

              <div aria-live="polite" aria-atomic="true">
                {invalidFields.length > 0 && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
                    <p className="font-medium">
                      {invalidFields.length === 1 ? "1 field needs attention:" : `${invalidFields.length} fields need attention:`}
                    </p>
                    <ul className="mt-1 list-disc pl-5">
                      {invalidFields.map((k) => (
                        <li key={k}>
                          <a
                            href={`#${TESTIMONIAL_FIELD_IDS[k]}`}
                            onClick={(e) => {
                              e.preventDefault();
                              document.getElementById(TESTIMONIAL_FIELD_IDS[k])?.focus();
                            }}
                            className="underline underline-offset-2 hover:no-underline"
                          >
                            {TESTIMONIAL_FIELD_LABELS[k]}: {errors[k]}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="tf-name">Your name {required}</Label>
                  <Input
                    id="tf-name"
                    autoComplete="name"
                    maxLength={LIMITS.name}
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    required
                    {...fieldA11y("name")}
                  />
                  {fieldError("name")}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tf-role">Your role {required}</Label>
                  <Input
                    id="tf-role"
                    autoComplete="organization-title"
                    maxLength={LIMITS.role}
                    value={form.role}
                    onChange={(e) => set("role", e.target.value)}
                    placeholder="CTO, Product owner…"
                    required
                    {...fieldA11y("role")}
                  />
                  {fieldError("role")}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tf-company">Company</Label>
                  <Input
                    id="tf-company"
                    autoComplete="organization"
                    maxLength={LIMITS.company}
                    value={form.company}
                    onChange={(e) => set("company", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tf-url">LinkedIn or website</Label>
                  <Input
                    id="tf-url"
                    type="url"
                    inputMode="url"
                    autoComplete="url"
                    maxLength={LIMITS.url}
                    value={form.url}
                    onChange={(e) => set("url", e.target.value)}
                    placeholder="https://linkedin.com/in/…"
                    {...fieldA11y("url")}
                  />
                  {fieldError("url")}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tf-project">Project or how we worked together</Label>
                <Input
                  id="tf-project"
                  maxLength={LIMITS.project}
                  value={projectValue}
                  onChange={(e) => {
                    setProjectTouched(true);
                    set("project", e.target.value);
                  }}
                  placeholder="Magento store migration, 2025"
                />
              </div>

              {/* Honeypot — invisible to people and screen readers */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor="tf-website">Website</label>
                <input
                  id="tf-website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={(e) => set("website", e.target.value)}
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium leading-none">Rating (optional)</legend>
                <div className="flex items-center gap-1 pt-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className="relative inline-flex h-9 w-9 items-center justify-center rounded-md">
                      <input
                        type="radio"
                        name="tf-rating"
                        value={n}
                        checked={form.rating === n}
                        onChange={() => set("rating", n)}
                        aria-label={RATING_LABELS[n]}
                        className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <Star
                        aria-hidden="true"
                        className={`pointer-events-none h-6 w-6 ${n <= form.rating ? "fill-yellow-400 text-yellow-500" : "text-muted-foreground"}`}
                      />
                    </label>
                  ))}
                  {form.rating > 0 && (
                    <Button type="button" variant="ghost" size="sm" className="ml-2" onClick={() => set("rating", 0)}>
                      Clear rating
                    </Button>
                  )}
                </div>
              </fieldset>

              <div className="space-y-2">
                <Label htmlFor="tf-content">Your testimonial {required}</Label>
                <Textarea
                  id="tf-content"
                  rows={6}
                  maxLength={LIMITS.contentMax}
                  value={form.content}
                  onChange={(e) => set("content", e.target.value)}
                  placeholder="What did we build, how was the collaboration, and what changed for you afterwards?"
                  required
                  {...fieldA11y("content", "tf-content-hint")}
                />
                {fieldError("content")}
                <p id="tf-content-hint" className="text-right text-xs text-muted-foreground">
                  {contentLength} / {LIMITS.contentMax} characters (at least {LIMITS.contentMin})
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-start gap-3">
                  <input
                    id="tf-consent"
                    type="checkbox"
                    checked={form.consent}
                    onChange={(e) => set("consent", e.target.checked)}
                    className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-[hsl(var(--primary))]"
                    {...fieldA11y("consent")}
                  />
                  <Label htmlFor="tf-consent" className="cursor-pointer text-sm font-normal leading-snug">
                    I agree that my testimonial, name, role and company may be published on this portfolio. {required}
                  </Label>
                </div>
                {fieldError("consent")}
              </div>

              {status === "error" && (
                <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
                  Your testimonial could not be sent. Please try again, or email it to{" "}
                  <a href={`mailto:${OWNER_EMAIL}`} className="font-medium underline underline-offset-2">
                    {OWNER_EMAIL}
                  </a>
                </div>
              )}

              <p role="status" className="sr-only">
                {status === "sending" ? "Sending your testimonial…" : ""}
              </p>

              <Button
                type="submit"
                aria-disabled={status === "sending" || undefined}
                className="h-12 w-full text-base shadow-glow aria-disabled:cursor-wait aria-disabled:opacity-80"
              >
                {status === "sending" ? (
                  <>
                    <Loader2 aria-hidden="true" className="mr-2 h-5 w-5 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Send aria-hidden="true" className="mr-2 h-5 w-5" />
                    Send testimonial
                  </>
                )}
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
