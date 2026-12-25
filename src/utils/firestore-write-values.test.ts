import { describe, expect, it } from "vitest";
import { sanitizeDoc, stripUndefined } from "@/utils/firestore-write";

/** Stand-ins for Firestore's class-based values (Timestamp, serverTimestamp(), …). */
class FakeTimestamp {
  constructor(public seconds: number, public nanoseconds: number) {}
  toMillis() {
    return this.seconds * 1000;
  }
}
class FakeSentinel {
  readonly _methodName = "serverTimestamp";
}

describe("stripUndefined keeps Firestore values intact", () => {
  // Regression: these were rebuilt as plain objects, which the SDK rejects
  // ("Unsupported field value: a custom object") because it matches by class.
  it("returns class instances by reference", () => {
    const ts = new FakeTimestamp(1, 0);
    const sentinel = new FakeSentinel();
    const out = stripUndefined({ at: ts, nested: { at: sentinel }, list: [ts] }) as Record<string, unknown>;
    expect(out.at).toBe(ts);
    expect((out.nested as Record<string, unknown>).at).toBe(sentinel);
    expect((out.list as unknown[])[0]).toBe(ts);
    expect(out.at).toBeInstanceOf(FakeTimestamp);
  });

  it("still cleans plain and null-prototype objects", () => {
    const bare = Object.assign(Object.create(null) as Record<string, unknown>, { a: 1, b: undefined });
    expect(stripUndefined({ bare })).toEqual({ bare: { a: 1 } });
  });

  it("sanitizeDoc drops the local id but keeps a Timestamp field", () => {
    const ts = new FakeTimestamp(2, 0);
    const out = sanitizeDoc({ id: "local-1", publishedAt: ts, note: undefined });
    expect(out).toEqual({ publishedAt: ts });
    expect(out.publishedAt).toBe(ts);
  });
});
