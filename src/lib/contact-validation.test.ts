import { describe, expect, it } from "vitest";
import { firstInvalidField, validateContact } from "./contact-validation";

const ok = {
  name: "Ada",
  email: "ada@example.com",
  message: "Hello",
  isMeeting: false,
  date: "",
  slot: "",
  slotValid: false,
};

describe("validateContact", () => {
  it("accepts a complete general message", () => {
    expect(validateContact(ok)).toEqual({});
  });

  it("flags empty and whitespace-only required fields", () => {
    const e = validateContact({ ...ok, name: "  ", email: "", message: "\n" });
    expect(Object.keys(e).sort()).toEqual(["email", "message", "name"]);
  });

  it("rejects a malformed email with an example of the expected format", () => {
    expect(validateContact({ ...ok, email: "ada@" }).email).toMatch(/name@example\.com/);
  });

  it("asks for a day, then a time, then a still-free time when booking a call", () => {
    const m = { ...ok, isMeeting: true };
    expect(validateContact(m)).toEqual({ date: expect.stringMatching(/day/) });
    expect(validateContact({ ...m, date: "2027-01-05" })).toEqual({ slot: expect.stringMatching(/time/) });
    expect(validateContact({ ...m, date: "2027-01-05", slot: "1", slotValid: false }).slot).toMatch(/no longer available/);
    expect(validateContact({ ...m, date: "2027-01-05", slot: "1", slotValid: true })).toEqual({});
  });

  it("puts a fully booked day on the day field, which stays focusable", () => {
    const e = validateContact({ ...ok, isMeeting: true, date: "2027-01-05", hasSlots: false });
    expect(e).toEqual({ date: expect.stringMatching(/No free times/) });
  });
});

describe("firstInvalidField", () => {
  it("follows the on-screen order", () => {
    expect(firstInvalidField({ message: "x", email: "y" })).toBe("email");
    expect(firstInvalidField({ slot: "x", message: "y" })).toBe("slot");
    expect(firstInvalidField({})).toBeUndefined();
  });
});
