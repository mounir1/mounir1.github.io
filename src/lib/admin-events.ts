import { useEffect, useState } from "react";
import { getDb } from "@/lib/firestore-client";
import { sanitizeDoc } from "@/utils/firestore-write";

/**
 * Owner-only activity log. Every admin action that changes data records one
 * event; the Overview tab shows the feed. Logging never blocks or fails the
 * action it describes.
 */
export const EVENTS_COLLECTION = "admin_events";

export type AdminEventType =
  | "content.created"
  | "content.updated"
  | "content.deleted"
  | "content.restored"
  | "content.purged"
  | "data.synced"
  | "data.reseeded"
  | "appointment.confirmed"
  | "appointment.declined"
  | "appointment.rescheduled"
  | "appointment.completed"
  | "message.status";

export interface AdminEvent {
  id: string;
  type: AdminEventType;
  summary: string;
  entity?: string;
  entityId?: string;
  at: number;
}

export function logAdminEvent(type: AdminEventType, summary: string, entity?: string, entityId?: string): void {
  void (async () => {
    try {
      const [{ addDoc, collection }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
      await addDoc(collection(db, EVENTS_COLLECTION), sanitizeDoc({ type, summary: summary.slice(0, 300), entity, entityId, at: Date.now() }));
    } catch {
      // Rules not deployed yet, offline, etc. The action itself already succeeded.
    }
  })();
}

export function useAdminEvents(max = 12) {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const [{ collection, onSnapshot, query, orderBy, limit }, db] = await Promise.all([
        import("firebase/firestore"),
        getDb(),
      ]);
      if (cancelled) return;
      // Single-field orderBy uses the automatic index, so no composite index is needed.
      unsub = onSnapshot(
        query(collection(db, EVENTS_COLLECTION), orderBy("at", "desc"), limit(max)),
        (snap) => setEvents(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminEvent, "id">) }))),
        () => setAvailable(false),
      );
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [max]);

  return { events, available };
}
