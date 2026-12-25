import { describe, expect, it } from "vitest";
import { asMillis, asNumber, asString, asStringArray } from "@/lib/doc-shape";

describe("asString", () => {
  it("keeps strings and stringifies numbers and booleans", () => {
    expect(asString("x")).toBe("x");
    expect(asString(2027)).toBe("2027");
    expect(asString(true)).toBe("true");
  });

  it("falls back for null, undefined, NaN and objects", () => {
    expect(asString(null)).toBe("");
    expect(asString(undefined, "dflt")).toBe("dflt");
    expect(asString(Number.NaN)).toBe("");
    expect(asString({ toString: () => "nope" })).toBe("");
    expect(asString(["a"])).toBe("");
  });
});

describe("asStringArray", () => {
  it("turns a lone string into a one-item list (a common hand-edit)", () => {
    expect(asStringArray("React")).toEqual(["React"]);
    expect(asStringArray("  ")).toEqual([]);
  });

  it("drops non-string entries and blanks, stringifies numbers", () => {
    expect(asStringArray(["React", null, 42, { a: 1 }, "", "Node"])).toEqual(["React", "42", "Node"]);
  });

  it("returns [] for anything else", () => {
    expect(asStringArray(undefined)).toEqual([]);
    expect(asStringArray({ 0: "a" })).toEqual([]);
    expect(asStringArray(7)).toEqual([]);
  });
});

describe("asMillis", () => {
  it("reads epoch numbers, numeric strings, ISO strings and Dates", () => {
    expect(asMillis(1700000000000)).toBe(1700000000000);
    expect(asMillis("1700000000000")).toBe(1700000000000);
    expect(asMillis("2024-01-02T00:00:00Z")).toBe(Date.UTC(2024, 0, 2));
    expect(asMillis(new Date(5))).toBe(5);
  });

  it("reads Firestore Timestamps, live (toMillis) or serialised ({seconds, nanoseconds})", () => {
    expect(asMillis({ toMillis: () => 1234 })).toBe(1234);
    expect(asMillis({ seconds: 1, nanoseconds: 500_000_000 })).toBe(1500);
  });

  it("is 0 for anything unreadable", () => {
    expect(asMillis(undefined)).toBe(0);
    expect(asMillis("soon")).toBe(0);
    expect(asMillis(Number.POSITIVE_INFINITY)).toBe(0);
    expect(asMillis(new Date("nope"))).toBe(0);
    expect(asMillis({})).toBe(0);
  });
});

describe("asNumber", () => {
  it("accepts finite numbers and numeric strings, else the fallback", () => {
    expect(asNumber(3)).toBe(3);
    expect(asNumber("90")).toBe(90);
    expect(asNumber("high", 50)).toBe(50);
    expect(asNumber(Number.NaN, 1)).toBe(1);
    expect(asNumber(null)).toBe(0);
  });
});
