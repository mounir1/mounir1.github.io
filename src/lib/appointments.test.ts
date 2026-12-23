import { describe, expect, it } from "vitest";
import {
  OWNER_TIMEZONE,
  freeSlots,
  appointmentEmail,
  appointmentSummary,
  bookableDates,
  buildIcs,
  dateInZone,
  googleCalendarUrl,
  isValidAppointmentRequest,
  mailtoUrl,
  slotsForDate,
  zoneOffsetMinutes,
  zonedToUtc,
  type Appointment,
} from "./appointments";

// Wed 2026-12-23 08:00 UTC (09:00 in Algiers)
const NOW = Date.UTC(2026, 11, 23, 8, 0);

const appt: Appointment = {
  start: Date.UTC(2027, 0, 4, 9, 0),
  durationMinutes: 30,
  timezone: "America/New_York",
  mode: "video",
  status: "requested",
};

describe("time zone maths", () => {
  it("knows Algiers is UTC+1 all year", () => {
    expect(zoneOffsetMinutes(Date.UTC(2026, 0, 15), OWNER_TIMEZONE)).toBe(60);
    expect(zoneOffsetMinutes(Date.UTC(2026, 6, 15), OWNER_TIMEZONE)).toBe(60);
  });

  it("converts wall-clock time to UTC, including across DST", () => {
    expect(zonedToUtc("2027-01-04", "10:00", OWNER_TIMEZONE)).toBe(Date.UTC(2027, 0, 4, 9, 0));
    expect(zonedToUtc("2026-07-01", "09:00", "Europe/Paris")).toBe(Date.UTC(2026, 6, 1, 7, 0));
    expect(zonedToUtc("2026-01-01", "09:00", "Europe/Paris")).toBe(Date.UTC(2026, 0, 1, 8, 0));
  });

  it("reads the calendar date in a zone", () => {
    expect(dateInZone(Date.UTC(2026, 11, 23, 23, 30), OWNER_TIMEZONE)).toBe("2026-12-24");
  });
});

describe("booking window", () => {
  it("offers Sunday–Thursday dates from tomorrow", () => {
    const dates = bookableDates(NOW);
    expect(dates[0]).toBe("2026-12-24"); // Thursday
    expect(dates).not.toContain("2026-12-25"); // Friday
    expect(dates).not.toContain("2026-12-26"); // Saturday
    expect(dates).toContain("2026-12-27"); // Sunday
  });

  it("produces half-hour slots 09:00–17:30 Algiers time, at least 12 h ahead", () => {
    const slots = slotsForDate("2027-01-04", NOW);
    expect(slots).toHaveLength(18);
    expect(slots[0]).toBe(Date.UTC(2027, 0, 4, 8, 0));
    expect(slotsForDate("2026-12-23", NOW)).toEqual([]);
  });

  it("validates a request", () => {
    expect(isValidAppointmentRequest(appt, NOW)).toBe(true);
    expect(isValidAppointmentRequest({ ...appt, start: NOW - 1 }, NOW)).toBe(false);
    expect(isValidAppointmentRequest({ ...appt, durationMinutes: 20 as 30 }, NOW)).toBe(false);
    expect(isValidAppointmentRequest({ ...appt, mode: "fax" as "video" }, NOW)).toBe(false);
  });
});

describe("outputs", () => {
  it("summarises in both zones", () => {
    const s = appointmentSummary(appt);
    expect(s).toContain("Video call, 30 min");
    expect(s).toContain("10:00");
    expect(s).toContain("their time: 04:00");
  });

  it("builds a Google Calendar link and an .ics file", () => {
    const url = new URL(googleCalendarUrl({ ...appt, meetingUrl: "https://meet.example/x" }, "Call", "Notes"));
    expect(url.searchParams.get("dates")).toBe("20270104T090000Z/20270104T093000Z");
    expect(url.searchParams.get("location")).toBe("https://meet.example/x");

    const ics = buildIcs(appt, { uid: "abc", title: "Call, with comma", description: "line1\nline2" });
    expect(ics).toContain("DTSTART:20270104T090000Z");
    expect(ics).toContain("DTEND:20270104T093000Z");
    expect(ics).toContain("SUMMARY:Call\\, with comma");
    expect(ics).toContain("DESCRIPTION:line1\\nline2");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });

  it("encodes mailto drafts", () => {
    const { subject, body } = appointmentEmail("confirm", appt, "Jane Doe", "Mounir");
    expect(body).toContain("Hi Jane");
    expect(subject).toContain("Confirmed");
    const url = mailtoUrl("jane@example.com", "Re: a & b", "x\ny");
    expect(url).toBe("mailto:jane@example.com?subject=Re%3A%20a%20%26%20b&body=x%0Ay");
  });
});

describe("freeSlots", () => {
  const H = 3600_000;
  const slots = [0, 0.5 * H, 1 * H, 1.5 * H, 2 * H];
  it("hides slots that overlap a confirmed call, for the chosen length", () => {
    const busy = [{ start: 1 * H, durationMinutes: 30 }];
    expect(freeSlots(slots, busy, 30)).toEqual([0, 0.5 * H, 1.5 * H, 2 * H]);
    // A 60-minute call starting 00:30 would run into the 01:00 booking.
    expect(freeSlots(slots, busy, 60)).toEqual([0, 1.5 * H, 2 * H]);
  });
  it("keeps everything when nothing is booked", () => {
    expect(freeSlots(slots, [], 45)).toEqual(slots);
  });
});
