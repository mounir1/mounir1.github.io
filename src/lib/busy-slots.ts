import { useEffect, useState } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { getDb } from "@/lib/firestore-client";
import type { Appointment, BusySlot } from "@/lib/appointments";

/**
 * Public, minimal mirror of confirmed calls (start + length only) so the
 * booking form can hide taken times. The inbox itself stays owner-only.
 * Doc id = the contact_messages id, so updates and removals are idempotent.
 */
export const BUSY_COLLECTION = "busy_slots";

const BLOCKING = new Set(["confirmed", "rescheduled"]);

export async function syncBusySlot(messageId: string, appt: Appointment): Promise<void> {
  if (!isFirebaseEnabled) return;
  const [{ doc, setDoc, deleteDoc }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  const ref = doc(db, BUSY_COLLECTION, messageId);
  if (BLOCKING.has(appt.status) && appt.start > Date.now()) {
    await setDoc(ref, { start: appt.start, durationMinutes: appt.durationMinutes });
  } else {
    await deleteDoc(ref);
  }
}

/** Loads upcoming busy slots once `enabled` turns true (the visitor chose "Book a call"). */
export function useBusySlots(enabled: boolean): BusySlot[] {
  const [busy, setBusy] = useState<BusySlot[]>([]);
  useEffect(() => {
    if (!enabled || !isFirebaseEnabled) return;
    let cancelled = false;
    void (async () => {
      try {
        const [{ collection, getDocs, query, where }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
        const snap = await getDocs(query(collection(db, BUSY_COLLECTION), where("start", ">", Date.now())));
        if (!cancelled) setBusy(snap.docs.map((d) => d.data() as BusySlot));
      } catch {
        // Unavailable → show every slot; the owner still confirms each request by hand.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return busy;
}
