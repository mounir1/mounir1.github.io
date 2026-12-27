import { describe, expect, it, vi } from "vitest";
import { adminTabUrl, commandReply, digestText, dueReminders, escapeHtml, formatNotification, handle, parsePayload, runScheduled, DIGEST_CRON, REMINDER_CRON, type Env, type MessagePayload } from "./index";

const env: Env = {
  TELEGRAM_BOT_TOKEN: "123:abc",
  TELEGRAM_CHAT_ID: "42",
  TELEGRAM_WEBHOOK_SECRET: "s3cret",
  ALLOWED_ORIGINS: "https://mounir1.github.io",
};

const valid = {
  kind: "appointment",
  name: "Jane <Doe>",
  email: "jane@example.com",
  subject: "Call request",
  type: "meeting",
  message: "Let's talk about a Magento migration & ERP",
  appointmentText: "Video call, 30 min — Mon 4 Jan 2027, 10:00 CET",
};

function notifyReq(body: unknown, origin = "https://mounir1.github.io", ip = String(Math.random())) {
  return new Request("https://w.example/notify", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("payload", () => {
  it("escapes HTML and formats appointments", () => {
    const p = parsePayload(valid)!;
    const text = formatNotification(p);
    expect(text).toContain("New call request");
    expect(text).toContain("Jane &lt;Doe&gt;");
    expect(text).toContain("Magento migration &amp; ERP");
    expect(text).toContain("10:00 CET");
    expect(escapeHtml("<b>")).toBe("&lt;b&gt;");
  });

  it("rejects missing or malformed fields", () => {
    expect(parsePayload(null)).toBeNull();
    expect(parsePayload({ ...valid, email: "nope" })).toBeNull();
    expect(parsePayload({ ...valid, message: "  " })).toBeNull();
  });

  it("drops appointment text from plain messages", () => {
    expect((parsePayload({ ...valid, kind: "message" }) as MessagePayload).appointmentText).toBeUndefined();
  });
});

describe("received time", () => {
  it("stamps notifications in Algiers time", () => {
    const p = parsePayload({ name: "Jane", email: "jane@example.com", message: "Hello", page: "/projects/nava-pms/" })!;
    const text = formatNotification(p, new Date("2026-12-24T13:05:00Z"));
    expect(text).toContain("Received 24 Dec, 14:05 (Algiers) · from /projects/nava-pms/");
  });
});

describe("POST /notify", () => {
  it("forwards to Telegram with an inbox button", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const res = await handle(notifyReq(valid), env, fetcher as unknown as typeof fetch);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://mounir1.github.io");
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.telegram.org/bot123:abc/sendMessage");
    const sent = JSON.parse(init.body as string);
    expect(sent.chat_id).toBe("42");
    expect(sent.parse_mode).toBe("HTML");
    expect(sent.reply_markup.inline_keyboard[0][0].text).toBe("Open inbox");
  });

  it("refuses other origins, bad JSON and oversized bodies", async () => {
    const fetcher = vi.fn();
    expect((await handle(notifyReq(valid, "https://evil.example"), env, fetcher)).status).toBe(403);
    expect((await handle(notifyReq("{oops"), env, fetcher)).status).toBe(400);
    expect((await handle(notifyReq({ ...valid, message: "x".repeat(9000) }), env, fetcher)).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rate-limits an IP after 5 requests a minute", async () => {
    const fetcher = vi.fn(async () => new Response("{}"));
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await handle(notifyReq(valid, undefined, "1.2.3.4"), env, fetcher as unknown as typeof fetch)).status);
    expect(statuses).toEqual([204, 204, 204, 204, 204, 429]);
  });

  it("answers CORS preflight", async () => {
    const res = await handle(
      new Request("https://w.example/notify", { method: "OPTIONS", headers: { Origin: "https://mounir1.github.io" } }),
      env,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Methods")).toContain("POST");
  });
});

describe("testimonial notifications", () => {
  const testimonial = {
    kind: "testimonial",
    id: "sub1",
    name: "Ada <Lovelace>",
    role: "CTO",
    company: "Engines & Co",
    project: "Checkout rebuild",
    rating: 4,
    message: "Mounir rebuilt our checkout in three weeks & it has been rock solid since.",
  };

  it("parses without an email and keeps only valid ratings", () => {
    const p = parsePayload(testimonial)!;
    expect(p.kind).toBe("testimonial");
    expect(p).toMatchObject({ name: "Ada <Lovelace>", role: "CTO", rating: 4 });
    expect((parsePayload({ ...testimonial, rating: 9 }) as { rating?: number }).rating).toBeUndefined();
    expect((parsePayload({ ...testimonial, rating: "5" }) as { rating?: number }).rating).toBeUndefined();
  });

  it("rejects a testimonial without a name or with too little text", () => {
    expect(parsePayload({ ...testimonial, name: " " })).toBeNull();
    expect(parsePayload({ ...testimonial, message: "Great!" })).toBeNull();
  });

  it("formats an escaped review card with stars and project", () => {
    const text = formatNotification(parsePayload(testimonial)!, new Date("2026-12-24T13:05:00Z"));
    expect(text).toContain("New testimonial to review");
    expect(text).toContain("Ada &lt;Lovelace&gt; · CTO · Engines &amp; Co");
    expect(text).toContain("★★★★☆ (4/5)");
    expect(text).toContain("📁 Checkout rebuild");
    expect(text).toContain("three weeks &amp; it");
    expect(text).toContain("Received 24 Dec, 14:05 (Algiers) · pending approval");
    expect(text).not.toContain("📧");
  });

  it("omits the stars line when there is no rating", () => {
    const { rating: _r, ...rest } = testimonial;
    expect(formatNotification(parsePayload(rest)!)).not.toContain("★");
  });

  it("forwards with a button to the Testimonials tab", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const res = await handle(notifyReq(testimonial), env, fetcher as unknown as typeof fetch);
    expect(res.status).toBe(204);
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    const button = JSON.parse(init.body as string).reply_markup.inline_keyboard[0][0];
    expect(button).toEqual({ text: "Review testimonial", url: "https://mounir1.github.io/admin#testimonials" });
  });

  it("derives the tab link from a custom ADMIN_URL", () => {
    expect(adminTabUrl({ ...env, ADMIN_URL: "https://example.com/admin#messages" }, "testimonials")).toBe("https://example.com/admin#testimonials");
    expect(adminTabUrl({ ...env, ADMIN_URL: "not a url" }, "testimonials")).toBe("https://mounir1.github.io/admin#testimonials");
  });
});

describe("GET /", () => {
  it("reports configuration without revealing secrets, with CORS for the site", async () => {
    const req = new Request("https://w.example/", { headers: { Origin: "https://mounir1.github.io" } });
    const res = await handle(req, env, vi.fn() as unknown as typeof fetch);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ ok: true, configured: true });
    expect(text).not.toContain(env.TELEGRAM_BOT_TOKEN);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://mounir1.github.io");
    const bare = await handle(new Request("https://w.example/"), { ...env, TELEGRAM_CHAT_ID: "" }, vi.fn() as unknown as typeof fetch);
    expect(await bare.json()).toEqual({ ok: true, configured: false });
  });
});

describe("bot commands", () => {
  const update = (text: string, id = 42, type = "private") => ({ message: { chat: { id, type }, text } });

  it("gives the owner status and inbox, visitors the contact link", () => {
    expect(commandReply(update("/start"), env)).toContain("Notifications are on");
    expect(commandReply(update("/status"), env)).toContain("running");
    expect(commandReply(update("/inbox"), env)).toContain("/admin#messages");
    expect(commandReply(update("/id"), env)).toContain("<code>42</code>");
    expect(commandReply(update("/start", 7), env)).toContain("portfolio assistant");
    expect(commandReply(update("/contact", 7), env)).toContain("/#contact");
    expect(commandReply(update("hello there", 7), env)).toContain("/#contact");
    expect(commandReply(update("/status", 7), env)).not.toContain("running");
    expect(commandReply(update("/inbox", 7), env)).not.toContain("admin");
    expect(commandReply(update("/start", 7, "group"), env)).toBeNull();
  });

  it("shows a visitor's chat id only while no owner is configured (setup)", () => {
    expect(commandReply(update("/id", 7), env)).toBeNull();
    expect(commandReply(update("/id", 7), { ...env, TELEGRAM_CHAT_ID: "" })).toContain("<code>7</code>");
  });

  it("formats a test notification without visitor fields", () => {
    const p = parsePayload({ kind: "test", name: "Admin", email: "owner@example.com", message: "test" });
    expect(p?.kind).toBe("test");
    expect(formatNotification(p!)).toContain("Test notification");
  });

  it("accepts secrets stored with a trailing newline", async () => {
    const fetcher = vi.fn(async () => new Response("{}"));
    const req = new Request("https://w.example/telegram", {
      method: "POST",
      headers: { "X-Telegram-Bot-Api-Secret-Token": "s3cret" },
      body: JSON.stringify({ message: { chat: { id: 42, type: "private" }, text: "/status" } }),
    });
    const res = await handle(req, { ...env, TELEGRAM_WEBHOOK_SECRET: "s3cret\r\n", TELEGRAM_CHAT_ID: "42\r\n" }, fetcher as unknown as typeof fetch);
    expect(res.status).toBe(200);
    const body = JSON.parse(String((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.text).toContain("running");
  });

  it("requires the webhook secret", async () => {
    const req = (secret?: string) =>
      new Request("https://w.example/telegram", {
        method: "POST",
        headers: secret ? { "X-Telegram-Bot-Api-Secret-Token": secret } : {},
        body: JSON.stringify(update("/id")),
      });
    const fetcher = vi.fn(async () => new Response("{}"));
    expect((await handle(req(), env, fetcher as unknown as typeof fetch)).status).toBe(401);
    expect((await handle(req("s3cret"), env, fetcher as unknown as typeof fetch)).status).toBe(200);
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

describe("scheduled reminders", () => {
  const at = (iso: string) => new Date(iso).getTime();
  const slot = (id: string, iso: string, durationMinutes = 30) => ({ id, start: at(iso), durationMinutes });

  it("reminds once, in the 15-minute run 45-60 minutes before the call", () => {
    const call = slot("a", "2026-12-24T14:00:00Z");
    expect(dueReminders([call], at("2026-12-24T13:00:00Z"))).toHaveLength(1); // exactly 60 min
    expect(dueReminders([call], at("2026-12-24T12:45:00Z"))).toHaveLength(0); // 75 min
    expect(dueReminders([call], at("2026-12-24T13:15:00Z"))).toHaveLength(0); // 45 min
  });

  it("lists today's remaining calls in Algiers time, or nothing", () => {
    const now = at("2026-12-24T07:00:00Z"); // 08:00 in Algiers
    const text = digestText([slot("b", "2026-12-24T15:30:00Z", 60), slot("a", "2026-12-24T09:00:00Z"), slot("c", "2026-12-25T09:00:00Z")], now);
    expect(text).toContain("Today: 2 calls");
    expect(text!.indexOf("10:00")).toBeLessThan(text!.indexOf("16:30"));
    expect(text).toContain("16:30 · 60 min");
    expect(digestText([slot("c", "2026-12-25T09:00:00Z")], now)).toBeNull();
  });

  it("reads busy_slots over public REST and sends through Telegram", async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      calls.push(String(url));
      if (String(url).includes("firestore.googleapis.com")) {
        return new Response(JSON.stringify({ documents: [{ name: "x/busy_slots/m1", fields: { start: { integerValue: String(at("2026-12-24T14:00:00Z")) }, durationMinutes: { integerValue: "30" } } }] }));
      }
      return new Response("{}");
    });
    const sent = await runScheduled(REMINDER_CRON, env, at("2026-12-24T13:00:00Z"), fetcher as unknown as typeof fetch);
    expect(sent).toBe(1);
    expect(calls[0]).toContain("/projects/mounircvapp/databases/(default)/documents/busy_slots");
    expect(calls[1]).toContain("/sendMessage");
    expect(await runScheduled(DIGEST_CRON, env, at("2026-12-24T16:00:00Z"), fetcher as unknown as typeof fetch)).toBe(0);
  });
});
