/**
 * Roadmap target dates are free text typed in the admin: a quarter
 * ("2027-Q2"), a month ("2027-06"), a day ("2027-06-30") or a year ("2027").
 * These helpers read all four so the public page can hide a target that has
 * already passed and the admin can flag it, instead of either side showing a
 * stale quarter or "Invalid Date".
 */

/** Timestamp of the last millisecond of the period, or null when unreadable. */
export function targetEnd(value: string | undefined): number | null {
  const v = typeof value === "string" ? value.trim() : "";
  let m = /^(\d{4})-Q([1-4])$/i.exec(v);
  if (m) return Date.UTC(+m[1], +m[2] * 3, 1) - 1;
  m = /^(\d{4})-(\d{2})$/.exec(v);
  if (m && +m[2] >= 1 && +m[2] <= 12) return Date.UTC(+m[1], +m[2], 1) - 1;
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (m) {
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3] + 1) - 1;
    return Number.isNaN(t) ? null : t;
  }
  m = /^(\d{4})$/.exec(v);
  if (m) return Date.UTC(+m[1] + 1, 0, 1) - 1;
  return null;
}

export const isTargetPast = (value: string | undefined, now = Date.now()): boolean => {
  const end = targetEnd(value);
  return end !== null && end < now;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-Q2" → "Q2 2027", "2027-06" → "Jun 2027", "2027-06-30" → "30 Jun 2027"; anything else as typed. */
export function formatTarget(value: string | undefined): string {
  const v = typeof value === "string" ? value.trim() : "";
  let m = /^(\d{4})-Q([1-4])$/i.exec(v);
  if (m) return `Q${m[2]} ${m[1]}`;
  m = /^(\d{4})-(\d{2})$/.exec(v);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${MONTHS[+m[2] - 1]} ${m[1]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
  return v;
}
