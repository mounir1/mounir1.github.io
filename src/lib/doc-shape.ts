/**
 * Read-side coercion for Firestore documents. The admin writes well-typed
 * data, but a document edited by hand in the console (or by an older version
 * of the admin) can miss a field or hold the wrong type: a number where a
 * string was expected, a single string instead of an array, a Firestore
 * Timestamp instead of epoch milliseconds. The public sections call string
 * and array methods on those fields, so one malformed document used to take
 * a whole section (or page) down. These helpers turn anything into the shape
 * the UI expects, and nothing else: they never invent content.
 */

/** A string, or `fallback` for null/undefined/objects. Numbers and booleans are stringified. */
export function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return String(value);
  return fallback;
}

/** An array of non-empty strings. A lone string becomes a one-item list; other entries are dropped. */
export function asStringArray(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value] : [];
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : ""))
    .filter((v) => v.trim() !== "");
}

/**
 * Epoch milliseconds from a number, a numeric or ISO date string, a Date or a
 * Firestore Timestamp (anything with toMillis() or seconds). 0 when unreadable,
 * which every caller already treats as "no date".
 */
export function asMillis(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : 0;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (value && typeof value === "object") {
    const v = value as { toMillis?: unknown; seconds?: unknown; nanoseconds?: unknown };
    if (typeof v.toMillis === "function") {
      const ms = Number((v.toMillis as () => unknown).call(value));
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof v.seconds === "number" && Number.isFinite(v.seconds)) {
      return v.seconds * 1000 + Math.floor((typeof v.nanoseconds === "number" ? v.nanoseconds : 0) / 1e6);
    }
  }
  return 0;
}

/** A finite number (numeric strings accepted), or `fallback`. */
export function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}
