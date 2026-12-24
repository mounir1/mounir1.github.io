import { describe, expect, it } from "vitest";
import { formatTarget, isTargetPast, targetEnd } from "./roadmap";

const at = (iso: string) => Date.parse(iso);

describe("roadmap target dates", () => {
  it("reads quarters, months, days and years to the end of the period", () => {
    expect(targetEnd("2025-Q3")).toBe(at("2025-10-01T00:00:00Z") - 1);
    expect(targetEnd("2026-Q4")).toBe(at("2027-01-01T00:00:00Z") - 1);
    expect(targetEnd("2027-06")).toBe(at("2027-07-01T00:00:00Z") - 1);
    expect(targetEnd("2027-06-30")).toBe(at("2027-07-01T00:00:00Z") - 1);
    expect(targetEnd("2027")).toBe(at("2028-01-01T00:00:00Z") - 1);
    expect(targetEnd("soon")).toBeNull();
    expect(targetEnd("2027-13")).toBeNull();
    expect(targetEnd(undefined)).toBeNull();
  });

  it("only calls a readable, finished period past", () => {
    const now = at("2026-12-24T12:00:00Z");
    expect(isTargetPast("2026-Q2", now)).toBe(true);
    expect(isTargetPast("2026-Q4", now)).toBe(false);
    expect(isTargetPast("2026-12-24", now)).toBe(false);
    expect(isTargetPast("someday", now)).toBe(false);
  });

  it("formats for display", () => {
    expect(formatTarget("2027-q2")).toBe("Q2 2027");
    expect(formatTarget("2027-06")).toBe("Jun 2027");
    expect(formatTarget("2027-06-03")).toBe("3 Jun 2027");
    expect(formatTarget("Spring")).toBe("Spring");
  });
});
