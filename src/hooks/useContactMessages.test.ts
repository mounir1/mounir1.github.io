import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  addDoc: vi.fn(),
  notify: vi.fn(async () => {}),
}));

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: true, hasRequiredConfig: true }));
vi.mock("@/lib/firestore-client", () => ({ getDb: async () => ({ __mock: "db" }) }));
vi.mock("@/lib/notify", () => ({ notifyOwner: h.notify }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  addDoc: h.addDoc,
}));

import { submitContactMessage, type ContactMessageInput } from "@/hooks/useContactMessages";

const base: ContactMessageInput = {
  name: "Jane",
  email: "jane@example.com",
  subject: "Call request",
  message: "Hello",
  type: "meeting",
  appointment: { start: Date.UTC(2027, 0, 4, 9), durationMinutes: 30, timezone: "UTC", mode: "video" },
};

beforeEach(() => {
  h.addDoc.mockReset();
  h.notify.mockClear();
});

describe("submitContactMessage", () => {
  it("stores the appointment as requested and notifies the owner", async () => {
    h.addDoc.mockResolvedValueOnce({ id: "m1" });
    await expect(submitContactMessage(base)).resolves.toBe("m1");

    const stored = h.addDoc.mock.calls[0][1];
    expect(stored).toMatchObject({ type: "meeting", status: "unread", appointment: { status: "requested", durationMinutes: 30 } });
    expect(h.notify).toHaveBeenCalledWith(expect.objectContaining({ kind: "appointment", id: "m1" }));
  });

  it("falls back to the legacy shape when the rules reject appointments", async () => {
    h.addDoc.mockRejectedValueOnce({ code: "permission-denied" }).mockResolvedValueOnce({ id: "m2" });
    await expect(submitContactMessage(base)).resolves.toBe("m2");

    const legacy = h.addDoc.mock.calls[1][1];
    expect(legacy.type).toBe("other");
    expect(legacy.appointment).toBeUndefined();
    expect(legacy.message).toMatch(/^\[Call request\] Video call, 30 min/);
    expect(h.notify).toHaveBeenCalledWith(expect.objectContaining({ kind: "appointment", id: "m2" }));
  });

  it("does not retry plain messages or other errors", async () => {
    h.addDoc.mockRejectedValueOnce({ code: "permission-denied" });
    const { appointment: _a, ...plain } = base;
    await expect(submitContactMessage({ ...plain, type: "general" })).rejects.toMatchObject({ code: "permission-denied" });
    expect(h.addDoc).toHaveBeenCalledOnce();
    expect(h.notify).not.toHaveBeenCalled();
  });
});
