/**
 * Appointment ("book a call") helpers shared by the public contact form, the
 * admin inbox and the Telegram notifier payload. Pure functions: no Firebase.
 *
 * Times are stored as a UTC epoch (`start`) plus the visitor's IANA zone, so
 * the admin can show both sides without guessing.
 */

export const OWNER_TIMEZONE = "Africa/Algiers";

/** Bookable window, in the owner's zone. */
export const BOOKING_HOURS = { first: "09:00", last: "17:30", stepMinutes: 30 };
export const BOOKING_DAYS_AHEAD = { min: 1, max: 45 };
/** 0 = Sunday … 6 = Saturday, in the owner's calendar. */
export const BOOKING_WEEKDAYS = [0, 1, 2, 3, 4];

export const MEETING_DURATIONS = [15, 30, 45, 60] as const;
export type MeetingDuration = (typeof MEETING_DURATIONS)[number];

export const MEETING_MODES = ["video", "phone"] as const;
export type MeetingMode = (typeof MEETING_MODES)[number];

export type AppointmentStatus = "requested" | "confirmed" | "declined" | "rescheduled" | "completed";

export interface Appointment {
  start: number;
  durationMinutes: MeetingDuration;
  timezone: string;
  mode: MeetingMode;
  status: AppointmentStatus;
  meetingUrl?: string;
  ownerNote?: string;
  updatedAt?: number;
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  declined: "Declined",
  rescheduled: "Reschedule proposed",
  completed: "Completed",
};

export const MODE_LABELS: Record<MeetingMode, string> = {
  video: "Video call",
  phone: "Phone call",
};

export function visitorTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Offset of `timeZone` from UTC at instant `ms`, in minutes (UTC+1 → 60). */
export function zoneOffsetMinutes(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** Wall-clock `date` (YYYY-MM-DD) + `time` (HH:MM) in `timeZone` → UTC epoch ms. */
export function zonedToUtc(date: string, time: string, timeZone: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the offset across a DST change.
  let guess = naive - zoneOffsetMinutes(naive, timeZone) * 60000;
  guess = naive - zoneOffsetMinutes(guess, timeZone) * 60000;
  return guess;
}

/** YYYY-MM-DD of instant `ms` in `timeZone`. */
export function dateInZone(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(ms),
  );
}

function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Dates (owner calendar) a visitor may pick from, starting tomorrow. */
export function bookableDates(now = Date.now()): string[] {
  const out: string[] = [];
  const today = dateInZone(now, OWNER_TIMEZONE);
  const [y, m, d] = today.split("-").map(Number);
  for (let i = BOOKING_DAYS_AHEAD.min; i <= BOOKING_DAYS_AHEAD.max; i++) {
    const date = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    if (BOOKING_WEEKDAYS.includes(weekdayOf(date))) out.push(date);
  }
  return out;
}

/** Slot start instants (UTC ms) on an owner-calendar date. */
export function slotsForDate(date: string, now = Date.now()): number[] {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const slots: number[] = [];
  for (let t = toMin(BOOKING_HOURS.first); t <= toMin(BOOKING_HOURS.last); t += BOOKING_HOURS.stepMinutes) {
    const hhmm = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    const ms = zonedToUtc(date, hhmm, OWNER_TIMEZONE);
    if (ms > now + 12 * 3600_000) slots.push(ms);
  }
  return slots;
}

/** A confirmed call, as published to the public busy_slots collection: no personal data. */
export interface BusySlot {
  start: number;
  durationMinutes: number;
}

/** Slots whose [start, start + duration) does not overlap any busy call. */
export function freeSlots(slots: number[], busy: BusySlot[], durationMinutes: number): number[] {
  return slots.filter((s) => {
    const end = s + durationMinutes * 60_000;
    return !busy.some((b) => s < b.start + b.durationMinutes * 60_000 && b.start < end);
  });
}

/** True when `Intl` knows the IANA zone (a typo or a forged value throws a RangeError there). */
export function isKnownTimezone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Never throws: the zone comes from a stored request (the visitor's browser,
 * or anyone posting to the public collection), and one unknown zone or
 * missing start used to throw a RangeError while rendering the admin inbox.
 * An unknown zone falls back to the owner's; an unreadable time says so.
 */
export function formatInZone(ms: number, timeZone: string, withDate = true): string {
  if (!Number.isFinite(ms)) return "unknown time";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: isKnownTimezone(timeZone) ? timeZone : OWNER_TIMEZONE,
    ...(withDate ? { weekday: "short", day: "numeric", month: "short", year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(ms));
}

export function formatDateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export function isValidAppointmentRequest(a: Pick<Appointment, "start" | "durationMinutes" | "mode" | "timezone">, now = Date.now()): boolean {
  return (
    Number.isInteger(a.start) &&
    a.start > now &&
    a.start < now + (BOOKING_DAYS_AHEAD.max + 2) * 86400_000 &&
    (MEETING_DURATIONS as readonly number[]).includes(a.durationMinutes) &&
    (MEETING_MODES as readonly string[]).includes(a.mode) &&
    isKnownTimezone(a.timezone)
  );
}

/** One line for subjects, notifications and the legacy message fallback. */
export function appointmentSummary(a: Pick<Appointment, "start" | "durationMinutes" | "mode" | "timezone">): string {
  const owner = formatInZone(a.start, OWNER_TIMEZONE);
  const visitor = a.timezone && a.timezone !== OWNER_TIMEZONE ? ` (their time: ${formatInZone(a.start, a.timezone, false)})` : "";
  return `${MODE_LABELS[a.mode]}, ${a.durationMinutes} min — ${owner}${visitor}`;
}

const icsStamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

export function googleCalendarUrl(a: Appointment, title: string, details: string): string {
  const end = a.start + a.durationMinutes * 60000;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${icsStamp(a.start)}/${icsStamp(end)}`,
    details: a.meetingUrl ? `${details}\n\nJoin: ${a.meetingUrl}` : details,
    ctz: OWNER_TIMEZONE,
  });
  if (a.meetingUrl) params.set("location", a.meetingUrl);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcs(a: Appointment, opts: { uid: string; title: string; description: string; attendeeEmail?: string; organizerEmail?: string }): string {
  const end = a.start + a.durationMinutes * 60000;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//mounir1.github.io//appointments//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${opts.uid}@mounir1.github.io`,
    `DTSTAMP:${icsStamp(Date.now())}`,
    `DTSTART:${icsStamp(a.start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${icsEscape(opts.title)}`,
    `DESCRIPTION:${icsEscape(a.meetingUrl ? `${opts.description}\n\nJoin: ${a.meetingUrl}` : opts.description)}`,
    ...(a.meetingUrl ? [`LOCATION:${icsEscape(a.meetingUrl)}`] : []),
    ...(opts.organizerEmail ? [`ORGANIZER:mailto:${opts.organizerEmail}`] : []),
    ...(opts.attendeeEmail ? [`ATTENDEE;RSVP=TRUE:mailto:${opts.attendeeEmail}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n");
}

export function mailtoUrl(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Email drafts for the admin's confirm / decline / reschedule actions. */
export function appointmentEmail(
  kind: "confirm" | "decline" | "reschedule",
  a: Appointment,
  name: string,
  ownerName: string,
): { subject: string; body: string } {
  const first = name.split(" ")[0] || name;
  const theirTime = formatInZone(a.start, a.timezone || OWNER_TIMEZONE);
  const signature = `\n\nBest regards,\n${ownerName}`;
  if (kind === "confirm") {
    return {
      subject: `Confirmed: ${MODE_LABELS[a.mode]} on ${theirTime}`,
      body:
        `Hi ${first},\n\nThanks for booking a call. I'm confirming our ${a.durationMinutes}-minute ${MODE_LABELS[a.mode].toLowerCase()} on ${theirTime}.` +
        (a.meetingUrl ? `\n\nJoin here: ${a.meetingUrl}` : a.mode === "phone" ? "\n\nI'll call you on the number you shared." : "\n\nI'll send the meeting link shortly before we start.") +
        `\n\nIf anything changes, just reply to this email.` +
        signature,
    };
  }
  if (kind === "decline") {
    return {
      subject: "About your call request",
      body:
        `Hi ${first},\n\nThank you for reaching out. Unfortunately I'm not able to take the call on ${theirTime}.` +
        `\n\nI'm happy to continue by email — feel free to share more details about what you have in mind.` +
        signature,
    };
  }
  return {
    subject: "New time for our call",
    body:
      `Hi ${first},\n\nThanks for booking a call. ${theirTime} doesn't work on my side — could one of these times suit you instead?\n\n- \n- \n- ` +
      `\n\nOr pick another slot at https://mounir1.github.io/#contact.` +
      signature,
  };
}
