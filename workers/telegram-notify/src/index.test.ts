import { describe, expect, it, vi } from "vitest";
import { commandReply, escapeHtml, formatNotification, handle, parsePayload, type Env } from "./index";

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
    expect(parsePayload({ ...valid, kind: "message" })!.appointmentText).toBeUndefined();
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

describe("bot commands", () => {
  const update = (text: string, id = 42, type = "private") => ({ message: { chat: { id, type }, text } });

  it("answers /id and /start for anyone, /status only for the owner", () => {
    expect(commandReply(update("/id", 7), env)).toContain("<code>7</code>");
    expect(commandReply(update("/start"), env)).toContain("Notifications are on");
    expect(commandReply(update("/start", 7), env)).toContain("only notifies the site owner");
    expect(commandReply(update("/status", 7), env)).toBeNull();
    expect(commandReply(update("/status"), env)).toContain("running");
    expect(commandReply(update("/id", 7, "group"), env)).toBeNull();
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
