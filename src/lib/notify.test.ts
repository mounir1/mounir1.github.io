import { describe, expect, it, vi } from "vitest";
import { checkNotifier, notifyOwner, sendTestNotification } from "./notify";

const URL_ = "https://notify.example.workers.dev/notify";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("notify", () => {
  it("does nothing without a notifier URL", async () => {
    const f = vi.fn();
    expect(await checkNotifier(undefined, f)).toBe("not-set-up");
    expect(await sendTestNotification(undefined, f)).toBe(0);
    await notifyOwner({ kind: "message", name: "a", email: "a@b.co", subject: "s", type: "general", message: "m" }, undefined);
    expect(f).not.toHaveBeenCalled();
  });

  it("reads the Worker health check from its root", async () => {
    const f = vi.fn(async () => json({ ok: true, configured: true }));
    expect(await checkNotifier(URL_, f as unknown as typeof fetch)).toBe("ready");
    expect((f.mock.calls[0] as unknown[])[0]).toBe("https://notify.example.workers.dev/");
    expect(await checkNotifier(URL_, (async () => json({ ok: true, configured: false })) as unknown as typeof fetch)).toBe("missing-secrets");
    expect(await checkNotifier(URL_, (async () => { throw new Error("down"); }) as unknown as typeof fetch)).toBe("unreachable");
  });

  it("posts a testimonial without an email or appointment text, and swallows network errors", async () => {
    const f = vi.fn(async (_u: unknown, _i: unknown) => {
      throw new Error("offline");
    });
    vi.stubGlobal("fetch", f);
    try {
      await expect(
        notifyOwner({ kind: "testimonial", id: "s1", name: "Ada", role: "CTO", rating: 5, message: "x".repeat(2000) }, URL_),
      ).resolves.toBeUndefined();
      const body = JSON.parse(String((f.mock.calls[0][1] as RequestInit).body));
      expect(body).toMatchObject({ kind: "testimonial", id: "s1", name: "Ada", role: "CTO", rating: 5 });
      expect(body.message).toHaveLength(1500);
      expect(body.email).toBeUndefined();
      expect(body.appointmentText).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("sends a test ping and reports the status", async () => {
    const f = vi.fn(async (_u: unknown, _i: unknown) => new Response(null, { status: 204 }));
    expect(await sendTestNotification(URL_, f as unknown as typeof fetch)).toBe(204);
    const init = f.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body)).kind).toBe("test");
  });
});
