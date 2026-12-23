import { appointmentSummary, type Appointment } from "@/lib/appointments";

/**
 * Fire-and-forget ping to the Telegram notifier Worker (workers/telegram-notify).
 * The bot token lives only in the Worker; the browser just posts the summary.
 * No URL configured → no-op, so the site works the same without the Worker.
 */
export interface OwnerNotification {
  kind: "message" | "appointment";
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

const NOTIFY_URL: string | undefined = import.meta.env.VITE_NOTIFY_URL;

export function notifyOwner(payload: OwnerNotification, url: string | undefined = NOTIFY_URL): Promise<void> {
  if (!url) return Promise.resolve();
  const body = {
    ...payload,
    message: payload.message.slice(0, 1500),
    appointmentText: payload.appointment ? appointmentSummary(payload.appointment) : undefined,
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
