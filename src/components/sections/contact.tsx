import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/track";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { submitContactMessage, type MessageType } from "@/hooks/useContactMessages";
import {
  MEETING_DURATIONS,
  MODE_LABELS,
  OWNER_TIMEZONE,
  bookableDates,
  formatDateLabel,
  formatInZone,
  isValidAppointmentRequest,
  slotsForDate,
  freeSlots,
  visitorTimezone,
  type MeetingDuration,
  type MeetingMode,
} from "@/lib/appointments";
import { BOOK_CALL_EVENT, consumeBookCallRequest } from "@/lib/book-call";
import { useBusySlots } from "@/lib/busy-slots";
import { SectionHeader } from "@/components/ui/section-header";
import {
  CONTACT_FIELD_IDS,
  CONTACT_FIELD_LABELS,
  CONTACT_FIELD_ORDER,
  firstInvalidField,
  validateContact,
  type ContactField,
} from "@/lib/contact-validation";
import {
  Mail, Phone, MapPin, Send, CheckCircle, Loader2,
  Linkedin, Github, MessageSquare, Briefcase, Users, Lightbulb, CalendarClock, Video,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const MESSAGE_TYPES: { value: MessageType; label: string; icon: LucideIcon; description: string }[] = [
  { value: "meeting",       label: "Book a Call",    icon: CalendarClock, description: "Pick a time for a 15–60 min video or phone call" },
  { value: "hire",          label: "Hire Me",        icon: Briefcase,     description: "Full-time or contract position" },
  { value: "project",       label: "Project",        icon: Lightbulb,     description: "New project collaboration" },
  { value: "collaboration", label: "Collaboration",  icon: Users,         description: "Partnership or open-source" },
  { value: "general",       label: "General",        icon: MessageSquare, description: "Say hello or ask a question" },
];

const BUDGET_OPTIONS = [
  "< $1,000",
  "$1,000 – $5,000",
  "$5,000 – $15,000",
  "$15,000 – $50,000",
  "$50,000+",
  "Let's discuss",
];

interface FormState {
  name: string;
  email: string;
  phone: string;
  company: string;
  subject: string;
  message: string;
  type: MessageType;
  budget: string;
  date: string;
  slot: string;
  duration: string;
  mode: MeetingMode;
  /** Honeypot: hidden from people, filled by naive bots. */
  website: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  company: "",
  subject: "",
  message: "",
  type: "general",
  budget: "",
  date: "",
  slot: "",
  duration: "30",
  mode: "video",
  website: "",
};

export function Contact() {
  const { settings } = useSettings();
  const info = settings?.personalInfo;
  const social = settings?.social;
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [sentMeeting, setSentMeeting] = useState("");
  const [attempted, setAttempted] = useState(false);
  const sentHeadingRef = useRef<HTMLHeadingElement>(null);

  function set(key: keyof FormState, value: string) {
    setForm((p) => ({ ...p, [key]: value, ...(key === "date" ? { slot: "" } : {}) }));
  }

  // Hero "Book a call" button and the shareable /#book link preselect the meeting form.
  useEffect(() => {
    const select = () => {
      if (consumeBookCallRequest()) {
        setStatus("idle");
        setForm((p) => ({ ...p, type: "meeting" }));
      }
    };
    select();
    window.addEventListener(BOOK_CALL_EVENT, select);
    window.addEventListener("hashchange", select);
    return () => {
      window.removeEventListener(BOOK_CALL_EVENT, select);
      window.removeEventListener("hashchange", select);
    };
  }, []);

  const isMeeting = form.type === "meeting";
  const [tz] = useState(visitorTimezone);
  const dates = useMemo(() => (isMeeting ? bookableDates() : []), [isMeeting]);
  const busy = useBusySlots(isMeeting);
  const slots = useMemo(
    () => (form.date ? freeSlots(slotsForDate(form.date), busy, Number(form.duration)) : []),
    [form.date, form.duration, busy],
  );
  const slotAvailable = slots.includes(Number(form.slot));
  const appointment =
    isMeeting && form.slot && slotAvailable
      ? {
          start: Number(form.slot),
          durationMinutes: Number(form.duration) as MeetingDuration,
          timezone: tz,
          mode: form.mode,
        }
      : undefined;
  const meetingReady = !isMeeting || (appointment !== undefined && isValidAppointmentRequest(appointment));
  const validationInput = {
    name: form.name,
    email: form.email,
    message: form.message,
    isMeeting,
    date: form.date,
    slot: form.slot,
    slotValid: meetingReady,
    hasSlots: slots.length > 0,
  };

  // After the first failed submit, each error clears as soon as its field is fixed.
  const errors = attempted ? validateContact(validationInput) : {};
  const invalidFields = CONTACT_FIELD_ORDER.filter((k) => errors[k]);

  useEffect(() => {
    if (status === "sent") sentHeadingRef.current?.focus();
  }, [status]);

  function fieldA11y(field: ContactField) {
    const invalid = Boolean(errors[field]);
    return {
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? `${CONTACT_FIELD_IDS[field]}-error` : undefined,
    };
  }

  function fieldError(field: ContactField) {
    const message = errors[field];
    if (!message) return null;
    return (
      <p id={`${CONTACT_FIELD_IDS[field]}-error`} className="text-xs font-medium text-red-600 dark:text-red-400">
        {message}
      </p>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "sending") return;
    const found = validateContact(validationInput);
    const first = firstInvalidField(found);
    if (first) {
      setAttempted(true);
      document.getElementById(CONTACT_FIELD_IDS[first])?.focus();
      return;
    }
    if (form.website) {
      // Bot filled the honeypot: pretend success, store nothing.
      setStatus("sent");
      return;
    }

    setStatus("sending");
    setErrorMsg("");

    try {
      await submitContactMessage({
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        company: form.company || undefined,
        subject:
          form.subject ||
          (appointment
            ? `Call request — ${formatInZone(appointment.start, OWNER_TIMEZONE)}`
            : `${selectedType.label} inquiry from ${form.name}`),
        message: form.message,
        type: form.type,
        budget: form.budget || undefined,
        appointment,
        metadata: {
          referrer: document.referrer,
          page: window.location.pathname,
        },
      });
      track(appointment ? "book_call_request" : "generate_lead", {
        form_type: form.type,
        duration: appointment?.durationMinutes,
        mode: appointment?.mode,
      });
      setSentMeeting(appointment ? formatInZone(appointment.start, tz) : "");
      setStatus("sent");
      setForm(EMPTY_FORM);
      setAttempted(false);
    } catch (err) {
      console.error("Failed to send message:", err);
      setStatus("error");
      setErrorMsg("Your message could not be sent. Please try again, or email me directly at");
    }
  }

  const selectedType = MESSAGE_TYPES.find((t) => t.value === form.type) ?? MESSAGE_TYPES[0];
  const showBudget = form.type === "hire" || form.type === "project";

  return (
    <section id="contact" className="py-24 px-6 bg-gradient-to-br from-card/20 via-background to-card/30">
      <div className="max-w-6xl mx-auto">

        {/* Section Header */}
        <SectionHeader
          className="mb-16"
          eyebrow="Contact"
          title="Let's"
          accent="Work Together"
          description="Have a project in mind or a role to fill? I read every message and reply within 24 hours."
        />

        <div className="grid lg:grid-cols-5 gap-12 items-start">

          {/* ── Left: Contact Info ── */}
          <div className="lg:col-span-2 space-y-8">

            {/* Message type selector */}
            <div className="space-y-3">
              <p id="cf-type-label" className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                What brings you here?
              </p>
              <div role="group" aria-labelledby="cf-type-label" className="grid grid-cols-2 gap-3">
                {MESSAGE_TYPES.map(({ value, label, icon: Icon, description }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => set("type", value)}
                    aria-pressed={form.type === value}
                    className={`p-3 rounded-xl border text-left transition-all duration-200 space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background ${value === "meeting" ? "col-span-2 " : ""}${
                      form.type === value
                        ? "bg-primary/10 border-primary shadow-sm"
                        : "bg-card/50 border-border/60 hover:border-primary/30 hover:bg-card/80"
                    }`}
                  >
                    <Icon aria-hidden="true" className={`h-4 w-4 ${form.type === value ? "text-primary" : "text-muted-foreground"}`} />
                    <div className="font-medium text-sm">{label}</div>
                    <div className="text-xs text-muted-foreground leading-tight">{description}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Contact details */}
            <div className="space-y-4 p-5 rounded-2xl bg-card/60 border border-border/60">
              <p className="font-semibold">Direct Contact</p>
              {[
                {
                  icon: Mail,
                  label: "Email",
                  value: info?.email ?? "mounir.webdev@gmail.com",
                  href: `mailto:${info?.email ?? "mounir.webdev@gmail.com"}`,
                },
                {
                  icon: Phone,
                  label: "Phone",
                  value: info?.phone ?? "+213 674 09 48 55",
                  href: `tel:${(info?.phone ?? "+213674094855").replace(/\s/g, "")}`,
                },
                {
                  icon: MapPin,
                  label: "Location",
                  value: info?.location ?? "Algeria • Remote worldwide",
                  href: undefined,
                },
              ].map(({ icon: Icon, label, value, href }) => (
                <div key={label} className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg shrink-0">
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{label}</div>
                    {href ? (
                      <a href={href} className="font-medium hover:text-primary transition-colors text-sm">
                        {value}
                      </a>
                    ) : (
                      <div className="font-medium text-sm">{value}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Social links */}
            <div className="flex gap-3">
              <a
                href={social?.linkedin ?? "https://linkedin.com/in/mounir1badi"}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card/60 border border-border/60 text-sm font-medium hover:bg-primary/5 hover:border-primary/30 transition-all duration-200"
              >
                <Linkedin className="h-4 w-4 text-[#0A66C2]" />
                LinkedIn
              </a>
              <a
                href={social?.github ?? "https://github.com/mounir1"}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card/60 border border-border/60 text-sm font-medium hover:bg-primary/5 hover:border-primary/30 transition-all duration-200"
              >
                <Github className="h-4 w-4" />
                GitHub
              </a>
            </div>

            {/* Response time */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              Typically responds within 24 hours
            </div>
          </div>

          {/* ── Right: Form ── */}
          <div className="lg:col-span-3">
            {status === "sent" ? (
              <div role="status" className="flex flex-col items-center justify-center py-20 text-center space-y-5 rounded-2xl bg-green-500/5 border border-green-500/20">
                <div className="p-4 bg-green-500/10 rounded-full">
                  <CheckCircle aria-hidden="true" className="h-10 w-10 text-green-600" />
                </div>
                <div className="space-y-2">
                  <h3 ref={sentHeadingRef} tabIndex={-1} className="text-xl font-bold focus:outline-none">{sentMeeting ? "Call Requested" : "Message Sent"}</h3>
                  <p className="text-muted-foreground max-w-sm mx-auto">
                    {sentMeeting
                      ? `Thanks! I've received your request for ${sentMeeting}. You'll get a confirmation by email within 24 hours.`
                      : "Thanks for reaching out. I'll get back to you within 24 hours."}
                  </p>
                </div>
                <Button variant="outline" onClick={() => { setStatus("idle"); setSentMeeting(""); }}>
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form
                id="book"
                onSubmit={handleSubmit}
                noValidate
                aria-describedby="cf-required-note"
                className="relative scroll-mt-28 space-y-5 p-6 md:p-8 rounded-2xl bg-card/60 border border-border/60 shadow-medium"
              >
                <p id="cf-required-note" className="text-xs text-muted-foreground">
                  Fields marked <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span>
                  <span className="sr-only">with an asterisk</span> are required.
                </p>

                {/* Error summary: polite live region, filled after a failed submit */}
                <div aria-live="polite" aria-atomic="true">
                  {invalidFields.length > 0 && (
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-700 dark:text-red-300">
                      <p className="font-medium">
                        {invalidFields.length === 1 ? "1 field needs attention:" : `${invalidFields.length} fields need attention:`}
                      </p>
                      <ul className="mt-1 list-disc pl-5">
                        {invalidFields.map((k) => (
                          <li key={k}>
                            <a
                              href={`#${CONTACT_FIELD_IDS[k]}`}
                              onClick={(e) => {
                                e.preventDefault();
                                document.getElementById(CONTACT_FIELD_IDS[k])?.focus();
                              }}
                              className="underline underline-offset-2 hover:no-underline"
                            >
                              {CONTACT_FIELD_LABELS[k]}: {errors[k]}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Name + Email */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="cf-name">
                      Full Name <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span>
                    </Label>
                    <Input
                      id="cf-name"
                      autoComplete="name"
                      value={form.name}
                      onChange={(e) => set("name", e.target.value)}
                      placeholder="John Smith"
                      required
                      {...fieldA11y("name")}
                    />
                    {fieldError("name")}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cf-email">
                      Email <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span>
                    </Label>
                    <Input
                      id="cf-email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => set("email", e.target.value)}
                      placeholder="john@company.com"
                      required
                      {...fieldA11y("email")}
                    />
                    {fieldError("email")}
                  </div>
                </div>

                {/* Company + Phone */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="cf-company">Company</Label>
                    <Input
                      id="cf-company"
                      autoComplete="organization"
                      value={form.company}
                      onChange={(e) => set("company", e.target.value)}
                      placeholder="Acme Corp"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cf-phone">Phone</Label>
                    <Input
                      id="cf-phone"
                      type="tel"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => set("phone", e.target.value)}
                      placeholder="+1 234 567 890"
                    />
                  </div>
                </div>

                {/* Honeypot — invisible to people and screen readers */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label htmlFor="cf-website">Website</label>
                  <input
                    id="cf-website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={(e) => set("website", e.target.value)}
                  />
                </div>

                {/* Appointment picker */}
                {isMeeting && (
                  <fieldset className="space-y-4 rounded-xl border border-primary/25 bg-primary/[0.04] p-4 md:p-5">
                    <legend className="px-1 text-sm font-semibold text-foreground flex items-center gap-2">
                      <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                      Choose a time
                    </legend>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="cf-date">Day <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span></Label>
                        <Select value={form.date} onValueChange={(v) => set("date", v)}>
                          <SelectTrigger id="cf-date" aria-required="true" {...fieldA11y("date")}>
                            <SelectValue placeholder="Select a day" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {dates.map((d) => (
                              <SelectItem key={d} value={d}>{formatDateLabel(d)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {fieldError("date")}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cf-slot">Time <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span></Label>
                        <Select value={form.slot} onValueChange={(v) => set("slot", v)} disabled={!form.date || slots.length === 0}>
                          <SelectTrigger
                            id="cf-slot"
                            aria-required="true"
                            {...fieldA11y("slot")}
                            aria-describedby={
                              [fieldA11y("slot")["aria-describedby"], form.date && slots.length === 0 ? "cf-slot-none" : undefined]
                                .filter(Boolean)
                                .join(" ") || undefined
                            }
                          >
                            <SelectValue placeholder={!form.date ? "Pick a day first" : slots.length ? "Select a time" : "No free times"} />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {slots.map((ms) => (
                              <SelectItem
                                key={ms}
                                value={String(ms)}
                                aria-label={`${formatInZone(ms, tz)}${tz !== OWNER_TIMEZONE ? `, ${formatInZone(ms, OWNER_TIMEZONE, false)} in Algiers` : ""}`}
                              >
                                {formatInZone(ms, tz, false)}
                                {tz !== OWNER_TIMEZONE && <span> · {formatInZone(ms, OWNER_TIMEZONE, false)}</span>}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {form.date && slots.length === 0 && (
                          <p id="cf-slot-none" className="text-xs text-muted-foreground">
                            No free times left on this day. Choose another day.
                          </p>
                        )}
                        {fieldError("slot")}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cf-duration">Duration</Label>
                        <Select value={form.duration} onValueChange={(v) => set("duration", v)}>
                          <SelectTrigger id="cf-duration">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {MEETING_DURATIONS.map((d) => (
                              <SelectItem key={d} value={String(d)}>{d} minutes</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cf-mode">Format</Label>
                        <Select value={form.mode} onValueChange={(v) => set("mode", v)}>
                          <SelectTrigger id="cf-mode">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(MODE_LABELS) as MeetingMode[]).map((m) => (
                              <SelectItem key={m} value={m}>{MODE_LABELS[m]}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-start gap-2">
                      <Video className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                      Times are shown in your time zone ({tz}). Requests are confirmed by email with a calendar invite.
                    </p>
                  </fieldset>
                )}

                {/* Subject */}
                <div className="space-y-2">
                  <Label htmlFor="cf-subject">Subject</Label>
                  <Input
                    id="cf-subject"
                    value={form.subject}
                    onChange={(e) => set("subject", e.target.value)}
                    placeholder={isMeeting ? "Optional — defaults to the requested time" : `${selectedType.label} inquiry`}
                  />
                </div>

                {/* Budget (conditional) */}
                {showBudget && (
                  <div className="space-y-2">
                    <Label htmlFor="cf-budget">Budget Range</Label>
                    <Select value={form.budget} onValueChange={(v) => set("budget", v)}>
                      <SelectTrigger id="cf-budget">
                        <SelectValue placeholder="Select budget range" />
                      </SelectTrigger>
                      <SelectContent>
                        {BUDGET_OPTIONS.map((b) => (
                          <SelectItem key={b} value={b}>{b}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Message */}
                <div className="space-y-2">
                  <Label htmlFor="cf-message">
                    Message <span aria-hidden="true" className="text-red-600 dark:text-red-400">*</span>
                  </Label>
                  <Textarea
                    id="cf-message"
                    value={form.message}
                    onChange={(e) => set("message", e.target.value)}
                    placeholder={
                      form.type === "hire"
                        ? "Tell me about the role, team, and what you're looking for…"
                        : form.type === "project"
                        ? "Describe your project, goals, timeline, and tech stack…"
                        : form.type === "meeting"
                        ? "What would you like to discuss? A few lines of context help me prepare."
                        : form.type === "collaboration"
                        ? "What are you building and how can we work together?"
                        : "Hi Mounir, I wanted to reach out because…"
                    }
                    rows={5}
                    required
                    {...fieldA11y("message")}
                  />
                  {fieldError("message")}
                  <div className="text-xs text-muted-foreground text-right">
                    {form.message.length} characters
                  </div>
                </div>

                {/* Error */}
                {status === "error" && (
                  <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-700 dark:text-red-300 text-sm">
                    {errorMsg}{" "}
                    <a href={`mailto:${info?.email ?? "mounir.webdev@gmail.com"}`} className="font-medium underline underline-offset-2">
                      {info?.email ?? "mounir.webdev@gmail.com"}
                    </a>
                  </div>
                )}

                <p role="status" className="sr-only">{status === "sending" ? "Sending your message…" : ""}</p>

                {/* Submit */}
                <Button
                  type="submit"
                  aria-disabled={status === "sending" || undefined}
                  className="w-full h-12 text-base shadow-glow hover:shadow-large transition-all duration-300 aria-disabled:cursor-wait aria-disabled:opacity-80"
                >
                  {status === "sending" ? (
                    <>
                      <Loader2 aria-hidden="true" className="h-5 w-5 mr-2 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    <>
                      {isMeeting ? <CalendarClock aria-hidden="true" className="h-5 w-5 mr-2" /> : <Send aria-hidden="true" className="h-5 w-5 mr-2" />}
                      {isMeeting ? "Request Call" : "Send Message"}
                    </>
                  )}
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  Your message is sent securely and stored privately. No spam, ever.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
