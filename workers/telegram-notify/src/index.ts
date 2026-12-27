/**
 * Telegram notifier for the portfolio contact form and testimonial requests.
 *
 *   POST /notify    — the site posts a summary after a message, call request or
 *                     testimonial (kind "testimonial", no email) is
 *                     stored in Firestore; this forwards it to the owner's chat.
 *   POST /telegram  — Telegram webhook for the bot's own commands (/start, /id,
 *                     /help, /status). Guarded by the webhook secret header.
 *   GET  /          — health check.
 *
 * The bot token never reaches the browser. /notify is public by nature (a
 * static site calls it), so it is limited by origin, size, shape and per-IP
 * rate. Worst case is a few junk pings, never a data leak.
 */

export interface Env {
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  ALLOWED_ORIGINS?: string;
  ADMIN_URL?: string;
  FIREBASE_PROJECT_ID?: string;
  LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
}

export interface MessagePayload {
  kind: "message" | "appointment" | "test";
  id?: string;
  name: string;
  email: string;
  company?: string;
  phone?: string;
  subject: string;
  type: string;
  message: string;
  budget?: string;
  appointmentText?: string;
  page?: string;
}

/** A client sent a testimonial from /testimonial; it waits for approval in Admin. No email is collected. */
export interface TestimonialPayload {
  kind: "testimonial";
  id?: string;
  name: string;
  role?: string;
  company?: string;
  project?: string;
  rating?: number;
  message: string;
}

export type NotifyPayload = MessagePayload | TestimonialPayload;

const MAX_BODY = 8_000;
const TYPE_LABELS: Record<string, string> = {
  general: "General",
  project: "Project inquiry",
  hire: "Hiring",
  collaboration: "Collaboration",
  meeting: "Call request",
  other: "Other",
};

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const str = (v: unknown, max: number): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

export function parsePayload(raw: unknown): NotifyPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = str(r.name, 100);
  const message = str(r.message, 1500);
  if (r.kind === "testimonial") {
    // Same limits as the testimonial_submissions rules (content is 40–1200 there).
    if (!name || !message || message.length < 40) return null;
    const rating = typeof r.rating === "number" && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 ? r.rating : undefined;
    return {
      kind: "testimonial",
      id: str(r.id, 64),
      name,
      role: str(r.role, 100),
      company: str(r.company, 120),
      project: str(r.project, 120),
      rating,
      message: message.slice(0, 1200),
    };
  }
  const email = str(r.email, 200);
  if (!name || !email || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  const kind = r.kind === "appointment" ? "appointment" : r.kind === "test" ? "test" : "message";
  return {
    kind,
    id: str(r.id, 64),
    name,
    email,
    company: str(r.company, 120),
    phone: str(r.phone, 40),
    subject: str(r.subject, 200) ?? "(no subject)",
    type: str(r.type, 30) ?? "general",
    message,
    budget: str(r.budget, 80),
    appointmentText: kind === "appointment" ? str(r.appointmentText, 300) : undefined,
    page: str(r.page, 200),
  };
}

/** "24 Dec, 14:05" in the owner's time zone (Algiers, no DST). */
export function receivedAt(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" }).format(now);
}

export function formatTestimonial(p: TestimonialPayload, now: Date = new Date()): string {
  const who = [p.name, p.role, p.company].filter(Boolean).map((s) => escapeHtml(s as string)).join(" · ");
  const lines = ["⭐ <b>New testimonial to review</b>", "", `👤 ${who}`];
  if (p.rating) lines.push(`${"★".repeat(p.rating)}${"☆".repeat(5 - p.rating)} (${p.rating}/5)`);
  if (p.project) lines.push(`📁 ${escapeHtml(p.project)}`);
  lines.push("", `“${escapeHtml(p.message)}”`);
  lines.push("", `<i>Received ${receivedAt(now)} (Algiers) · pending approval</i>`);
  return lines.join("\n").slice(0, 4000);
}

export function formatNotification(p: NotifyPayload, now: Date = new Date()): string {
  if (p.kind === "testimonial") return formatTestimonial(p, now);
  if (p.kind === "test") return "🔔 <b>Test notification</b>\n\nSent from Admin → Settings. Messages and call requests will arrive here like this.";
  const lines: string[] = [];
  lines.push(p.kind === "appointment" ? "📅 <b>New call request</b>" : `✉️ <b>New message</b> · ${escapeHtml(TYPE_LABELS[p.type] ?? p.type)}`);
  lines.push("");
  if (p.appointmentText) lines.push(`🕒 <b>${escapeHtml(p.appointmentText)}</b>`, "");
  lines.push(`👤 ${escapeHtml(p.name)}${p.company ? ` · ${escapeHtml(p.company)}` : ""}`);
  lines.push(`📧 ${escapeHtml(p.email)}`);
  if (p.phone) lines.push(`📞 ${escapeHtml(p.phone)}`);
  if (p.budget) lines.push(`💰 ${escapeHtml(p.budget)}`);
  lines.push("", `<b>${escapeHtml(p.subject)}</b>`, escapeHtml(p.message));
  lines.push("", `<i>Received ${receivedAt(now)} (Algiers)${p.page && p.page !== "/" ? ` · from ${escapeHtml(p.page)}` : ""}</i>`);
  return lines.join("\n").slice(0, 4000);
}

function allowedOrigin(req: Request, env: Env): string | null {
  const origin = req.headers.get("Origin");
  if (!origin) return null;
  const list = (env.ALLOWED_ORIGINS ?? "https://mounir1.github.io").split(",").map((s) => s.trim());
  return list.includes(origin) ? origin : null;
}

function cors(origin: string | null): Record<string, string> {
  return origin
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      }
    : {};
}

// Best-effort fallback when the rate-limit binding is absent (wrangler dev, tests).
const memoryHits = new Map<string, number[]>();
async function allow(ip: string, env: Env, now = Date.now()): Promise<boolean> {
  if (env.LIMITER) return (await env.LIMITER.limit({ key: ip })).success;
  const recent = (memoryHits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 5) return false;
  recent.push(now);
  memoryHits.set(ip, recent);
  return true;
}

export async function sendTelegram(
  env: Env,
  chatId: string | number,
  text: string,
  buttons?: { text: string; url: string }[],
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  const res = await fetcher(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(buttons?.length ? { reply_markup: { inline_keyboard: [buttons] } } : {}),
    }),
  });
  return res.ok;
}

/** ADMIN_URL points at the inbox tab; other tabs share its page with another hash. */
export function adminTabUrl(env: Env, tab: string): string {
  try {
    const url = new URL(env.ADMIN_URL ?? "https://mounir1.github.io/admin");
    url.hash = tab;
    return url.toString();
  } catch {
    return `https://mounir1.github.io/admin#${tab}`;
  }
}

async function handleNotify(req: Request, env: Env, fetcher: typeof fetch): Promise<Response> {
  const origin = allowedOrigin(req, env);
  const headers = cors(origin);
  if (!origin) return new Response("forbidden origin", { status: 403 });
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return new Response("not configured", { status: 503, headers });

  const ip = req.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!(await allow(ip, env))) return new Response("slow down", { status: 429, headers });

  const text = await req.text();
  if (text.length > MAX_BODY) return new Response("too large", { status: 413, headers });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return new Response("bad json", { status: 400, headers });
  }
  const payload = parsePayload(raw);
  if (!payload) return new Response("invalid payload", { status: 400, headers });

  const button =
    payload.kind === "testimonial"
      ? { text: "Review testimonial", url: adminTabUrl(env, "testimonials") }
      : { text: "Open inbox", url: env.ADMIN_URL ?? "https://mounir1.github.io/admin#messages" };
  const ok = await sendTelegram(env, env.TELEGRAM_CHAT_ID, formatNotification(payload), [button], fetcher);
  return new Response(null, { status: ok ? 204 : 502, headers });
}

interface TelegramUpdate {
  message?: { chat: { id: number; type: string }; text?: string; from?: { first_name?: string } };
}

const SITE = "https://mounir1.github.io";

export function commandReply(update: TelegramUpdate, env: Env): string | null {
  const msg = update.message;
  if (!msg?.text || msg.chat.type !== "private") return null;
  const cmd = msg.text.trim().split(/\s+/)[0].split("@")[0].toLowerCase();
  const isOwner = String(msg.chat.id) === String(env.TELEGRAM_CHAT_ID);
  const admin = env.ADMIN_URL ?? `${SITE}/admin#messages`;
  const firstName = msg.from?.first_name ? ` ${escapeHtml(msg.from.first_name)}` : "";

  if (isOwner) {
    switch (cmd) {
      case "/start":
        return "👋 Notifications are on. Every contact-form message and call request from the portfolio lands here, with a button to open it in your inbox.";
      case "/status":
        return "✅ Notifier is running and this chat receives the alerts.";
      case "/inbox":
        return `📥 Your inbox: ${admin}`;
      case "/id":
        return `This chat's id is <code>${msg.chat.id}</code>.`;
      case "/help":
        return "/status — check the notifier\n/inbox — link to messages and calls\n/id — this chat's id\n/start — what this bot does";
      default:
        return null;
    }
  }

  switch (cmd) {
    case "/start":
      return (
        `👋 Hi${firstName}. This is Mounir Abderrahmani's portfolio assistant. It forwards messages from the website to Mounir and doesn't read replies here.\n\n` +
        `To start a project, ask a question or book a 30-minute call, use the form at ${SITE}/#contact`
      );
    case "/contact":
      return `✉️ Write or book a call: ${SITE}/#contact\n💼 Projects and experience: ${SITE}`;
    case "/help":
      return "/start — what this bot does\n/contact — how to reach Mounir";
    case "/id":
      // Setup helper: the owner needs it before TELEGRAM_CHAT_ID is set.
      return env.TELEGRAM_CHAT_ID ? null : `Your chat id is <code>${msg.chat.id}</code>.`;
    default:
      return `I only pass on messages from the website. To reach Mounir, use ${SITE}/#contact`;
  }
}

async function handleWebhook(req: Request, env: Env, fetcher: typeof fetch): Promise<Response> {
  if (!env.TELEGRAM_WEBHOOK_SECRET || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("unauthorized", { status: 401 });
  }
  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return new Response("ok");
  }
  const reply = commandReply(update, env);
  if (reply && update.message) await sendTelegram(env, update.message.chat.id, reply, undefined, fetcher);
  // Always 200 so Telegram does not retry.
  return new Response("ok");
}

/**
 * Secrets set by piping into `wrangler secret put` can pick up a trailing
 * newline (Windows shells add CRLF). URLs and Telegram ignore it, an exact
 * header comparison does not, so normalise every secret once.
 */
export function cleanEnv(env: Env): Env {
  return {
    ...env,
    TELEGRAM_BOT_TOKEN: (env.TELEGRAM_BOT_TOKEN ?? "").trim(),
    TELEGRAM_CHAT_ID: (env.TELEGRAM_CHAT_ID ?? "").trim(),
    TELEGRAM_WEBHOOK_SECRET: env.TELEGRAM_WEBHOOK_SECRET?.trim(),
  };
}

export async function handle(req: Request, rawEnv: Env, fetcher: typeof fetch = fetch): Promise<Response> {
  const env = cleanEnv(rawEnv);
  const { pathname } = new URL(req.url);
  if (pathname === "/notify") {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(allowedOrigin(req, env)) });
    if (req.method === "POST") return handleNotify(req, env, fetcher);
  }
  if (pathname === "/telegram" && req.method === "POST") return handleWebhook(req, env, fetcher);
  if (pathname === "/" && req.method === "GET") {
    // Health check, readable by the admin page: says whether secrets are set, never their values.
    const body = JSON.stringify({ ok: true, configured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) });
    return new Response(body, { headers: { "Content-Type": "application/json", ...cors(allowedOrigin(req, env)) } });
  }
  return new Response("not found", { status: 404 });
}

// ── Scheduled: call reminders and the morning digest ────────────────────────
// Reads the public busy_slots mirror (start + length of confirmed calls, no
// visitor data), so the Worker needs no Firebase credentials.

export interface BusySlot {
  id: string;
  start: number;
  durationMinutes: number;
}

export const REMINDER_CRON = "*/15 * * * *";
export const DIGEST_CRON = "0 7 * * *"; // 08:00 in Algiers (UTC+1, no DST)

export async function fetchBusySlots(env: Env, fetcher: typeof fetch = fetch): Promise<BusySlot[]> {
  const project = env.FIREBASE_PROJECT_ID ?? "mounircvapp";
  const res = await fetcher(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/busy_slots?pageSize=300`);
  if (!res.ok) throw new Error(`busy_slots: HTTP ${res.status}`);
  const j = (await res.json()) as { documents?: { name: string; fields?: Record<string, { integerValue?: string; doubleValue?: number }> }[] };
  const num = (v?: { integerValue?: string; doubleValue?: number }) => Number(v?.integerValue ?? v?.doubleValue ?? NaN);
  return (j.documents ?? [])
    .map((d) => ({ id: d.name.split("/").pop() ?? "", start: num(d.fields?.start), durationMinutes: num(d.fields?.durationMinutes) || 30 }))
    .filter((s) => Number.isFinite(s.start));
}

const algiersTime = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" }).format(new Date(ms));
const algiersDay = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Africa/Algiers" }).format(new Date(ms));

/**
 * Calls starting in (45, 60] minutes. With a 15-minute cron each call falls in
 * exactly one run's window, so no state is needed to avoid duplicates.
 */
export function dueReminders(slots: BusySlot[], now: number): BusySlot[] {
  return slots.filter((s) => {
    const mins = (s.start - now) / 60_000;
    return mins > 45 && mins <= 60;
  });
}

export function reminderText(s: BusySlot): string {
  return `⏰ <b>Call in 1 hour</b>\n\n${algiersTime(s.start)} (Algiers) · ${s.durationMinutes} min\nDetails and the visitor's contact are in your inbox.`;
}

/** Today's calls (Algiers day) still ahead, earliest first; null when there are none. */
export function digestText(slots: BusySlot[], now: number): string | null {
  const today = algiersDay(now);
  const todays = slots.filter((s) => s.start > now && algiersDay(s.start) === today).sort((a, b) => a.start - b.start);
  if (!todays.length) return null;
  const lines = todays.map((s) => `• ${algiersTime(s.start)} · ${s.durationMinutes} min`);
  return `☀️ <b>Today: ${todays.length} call${todays.length > 1 ? "s" : ""}</b>\n\n${lines.join("\n")}`;
}

export async function runScheduled(cron: string, rawEnv: Env, now = Date.now(), fetcher: typeof fetch = fetch): Promise<number> {
  const env = cleanEnv(rawEnv);
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return 0;
  const slots = await fetchBusySlots(env, fetcher);
  const admin = env.ADMIN_URL ?? `${SITE}/admin#messages`;
  const button = [{ text: "Open inbox", url: admin }];
  if (cron === DIGEST_CRON) {
    const text = digestText(slots, now);
    if (text) await sendTelegram(env, env.TELEGRAM_CHAT_ID, text, button, fetcher);
    return text ? 1 : 0;
  }
  const due = dueReminders(slots, now);
  for (const s of due) await sendTelegram(env, env.TELEGRAM_CHAT_ID, reminderText(s), button, fetcher);
  return due.length;
}

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
  scheduled: (event: { cron: string }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) => {
    ctx.waitUntil(runScheduled(event.cron, env));
  },
};
