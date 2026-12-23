import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OWNER_EMAIL, isOwnerUser } from "../src/lib/owner";

const rules = readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
const ownerFn = rules.match(/function isOwner\(\) \{[\s\S]*?\n\s*\}/)?.[0] ?? "";

describe("firestore.rules owner check", () => {
  it("requires a verified email for the owner", () => {
    expect(ownerFn).toContain("request.auth.token.email_verified == true");
    expect(ownerFn).toContain(`request.auth.token.email == "${OWNER_EMAIL}"`);
  });

  it("has no placeholder UID branch", () => {
    expect(rules).not.toMatch(/REPLACE_WITH/);
  });

  it("matches the UI owner gate", () => {
    expect(isOwnerUser({ email: OWNER_EMAIL, emailVerified: true })).toBe(true);
    expect(isOwnerUser({ email: OWNER_EMAIL, emailVerified: false })).toBe(false);
    expect(isOwnerUser({ email: "someone@example.com", emailVerified: true })).toBe(false);
    expect(isOwnerUser(null)).toBe(false);
  });
});
