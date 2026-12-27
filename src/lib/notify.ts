import { appointmentSummary, type Appointment } from "@/lib/appointments";

/**
 * Fire-and-forget ping to the Telegram notifier Worker (workers/telegram-notify).
 * The bot token lives only in the Worker; the browser just posts the summary.
 * No URL configured → no-op, so the site works the same without the Worker.
 */
export interface MessageNotification {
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
  appointment?: Pick<Appointment, "start" | "durationMinutes" | "timezone" | "mode">;
  page?: string;
}

/** A client sent a testimonial from /testimonial; it waits for approval in Admin. */
export interface TestimonialNotification {
  kind: "testimonial";
  id?: string;
  name: string;
  role?: string;
  company?: string;
  project?: string;
  rating?: number;
  message: string;
}

export type OwnerNotification = MessageNotification | TestimonialNotification;

export const NOTIFY_URL: string | undefined = import.meta.env.VITE_NOTIFY_URL;

export type NotifierStatus = "not-set-up" | "ready" | "missing-secrets" | "unreachable";

/** Admin health check: is the Worker deployed and does it have its secrets? */
export async function checkNotifier(url: string | undefined = NOTIFY_URL, fetcher: typeof fetch = fetch): Promise<NotifierStatus> {
  if (!url) return "not-set-up";
  try {
    const res = await fetcher(new URL("/", url).toString(), { signal: AbortSignal.timeout(8000) });
    const j = (await res.json()) as { ok?: boolean; configured?: boolean };
    return j.configured ? "ready" : "missing-secrets";
  } catch {
    return "unreachable";
  }
}

/** Sends a test ping through the real path; resolves to the Worker's HTTP status (0 = network error). */
export async function sendTestNotification(url: string | undefined = NOTIFY_URL, fetcher: typeof fetch = fetch): Promise<number> {
  if (!url) return 0;
  try {
    const res = await fetcher(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "test", name: "Admin", email: "admin@mounir1.github.io", subject: "Test", type: "other", message: "Test notification" }),
    });
    return res.status;
  } catch {
    return 0;
  }
}

export function notifyOwner(payload: OwnerNotification, url: string | undefined = NOTIFY_URL): Promise<void> {
  if (!url) return Promise.resolve();
  const body = {
    ...payload,
    message: payload.message.slice(0, 1500),
    appointmentText: payload.kind !== "testimonial" && payload.appointment ? appointmentSummary(payload.appointment) : undefined,
  };
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).then(
    () => undefined,
    () => undefined,
  );
}
