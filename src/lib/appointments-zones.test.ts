import { describe, expect, it } from "vitest";
import {
  appointmentEmail,
  appointmentSummary,
  bookableDates,
  dateInZone,
  formatInZone,
  isKnownTimezone,
  isValidAppointmentRequest,
  OWNER_TIMEZONE,
  slotsForDate,
  zonedToUtc,
  type Appointment,
} from "@/lib/appointments";

const NOW = Date.UTC(2026, 2, 10, 12); // Tue 10 Mar 2026, 13:00 in Algiers

describe("unknown or forged time zones", () => {
  it("knows real IANA zones and rejects typos and junk", () => {
    expect(isKnownTimezone("Europe/Paris")).toBe(true);
    expect(isKnownTimezone("UTC")).toBe(true);
    expect(isKnownTimezone("Mars/Olympus_Mons")).toBe(false);
    expect(isKnownTimezone("")).toBe(false);
    expect(isKnownTimezone(42)).toBe(false);
    expect(isKnownTimezone("A".repeat(65))).toBe(false);
  });

  // Regression: the admin inbox renders "Their time: formatInZone(start, timezone)".
  // A request posted with a zone Intl does not know threw a RangeError there.
  it("formatInZone falls back to the owner's zone instead of throwing", () => {
    const start = Date.UTC(2026, 2, 12, 9);
    expect(() => formatInZone(start, "Not/AZone")).not.toThrow();
    expect(formatInZone(start, "Not/AZone")).toBe(formatInZone(start, OWNER_TIMEZONE));
  });

  it("formatInZone says so for a missing or non-numeric start", () => {
    expect(formatInZone(Number.NaN, OWNER_TIMEZONE)).toBe("unknown time");
    expect(formatInZone(undefined as unknown as number, OWNER_TIMEZONE)).toBe("unknown time");
  });

  it("summaries and email drafts survive a bad zone (notifier + admin actions)", () => {
    const a: Appointment = {
      start: Date.UTC(2026, 2, 12, 9),
      durationMinutes: 30,
      timezone: "Nowhere/Land",
      mode: "video",
      status: "requested",
    };
    expect(() => appointmentSummary(a)).not.toThrow();
    expect(() => appointmentEmail("confirm", a, "Ada Lovelace", "Mounir")).not.toThrow();
  });

  it("a request with an unknown zone is not valid", () => {
    const base = { start: NOW + 3 * 86400_000, durationMinutes: 30 as const, mode: "video" as const };
    expect(isValidAppointmentRequest({ ...base, timezone: "America/New_York" }, NOW)).toBe(true);
    expect(isValidAppointmentRequest({ ...base, timezone: "Nowhere/Land" }, NOW)).toBe(false);
  });
});

describe("Algiers vs visitor zones", () => {
  it("a 09:00 Algiers slot is 08:00 UTC both sides of the EU and US DST changes", () => {
    // Algiers has no DST; the visitor's zone shifting must not move the slot.
    for (const date of ["2026-03-08", "2026-03-29", "2026-10-25", "2026-11-01", "2026-07-15", "2026-12-31"]) {
      const ms = zonedToUtc(date, "09:00", OWNER_TIMEZONE);
      expect(new Date(ms).toISOString()).toBe(`${date}T08:00:00.000Z`);
    }
  });

  it("shows the visitor's wall clock across their own DST change", () => {
    // Same Algiers slot one week apart around the US switch (8 Mar 2026).
    const before = zonedToUtc("2026-03-05", "15:00", OWNER_TIMEZONE);
    const after = zonedToUtc("2026-03-12", "15:00", OWNER_TIMEZONE);
    expect(formatInZone(before, "America/New_York", false)).toMatch(/^09:00/);
    expect(formatInZone(after, "America/New_York", false)).toMatch(/^10:00/);
  });

  it("reads the owner's calendar date, not UTC's, near midnight", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Algiers.
    const ms = Date.UTC(2026, 11, 31, 23, 30);
    expect(dateInZone(ms, OWNER_TIMEZONE)).toBe("2027-01-01");
    expect(dateInZone(ms, "America/Los_Angeles")).toBe("2026-12-31");
  });

  it("bookable dates start from the owner's tomorrow even late in the UTC day", () => {
    // 23:30 UTC Thu 31 Dec 2026 = Fri 1 Jan 2027 00:30 in Algiers → tomorrow is Sat 2 Jan (not bookable).
    const dates = bookableDates(Date.UTC(2026, 11, 31, 23, 30));
    expect(dates[0]).toBe("2027-01-03"); // Sunday
    expect(dates).not.toContain("2027-01-01");
    expect(dates).not.toContain("2027-01-02");
  });

  it("every slot of a day is on the half hour in Algiers, 09:00–17:30", () => {
    const slots = slotsForDate("2026-03-15", NOW);
    expect(slots).toHaveLength(18);
    const labels = slots.map((ms) => formatInZone(ms, OWNER_TIMEZONE, false).slice(0, 5));
    expect(labels[0]).toBe("09:00");
    expect(labels[labels.length - 1]).toBe("17:30");
  });
});
