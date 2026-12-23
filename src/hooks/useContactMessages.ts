import { useEffect, useState } from "react";
import { syncBusySlot } from "@/lib/busy-slots";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { getDb } from "@/lib/firestore-client";
import { sanitizeDoc } from "@/utils/firestore-write";
import { appointmentSummary, type Appointment } from "@/lib/appointments";
import { notifyOwner } from "@/lib/notify";

export type MessageStatus = "unread" | "read" | "replied" | "archived" | "spam";
export type MessageType = "general" | "project" | "hire" | "collaboration" | "meeting" | "other";

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  phone?: string;
  company?: string;
  budget?: string;
  type: MessageType;
  status: MessageStatus;
  appointment?: Appointment;
  metadata?: {
    userAgent?: string;
    referrer?: string;
    page?: string;
  };
  createdAt: number;
  readAt?: number;
  repliedAt?: number;
}

export type ContactMessageInput = Omit<ContactMessage, "id" | "createdAt" | "status" | "appointment"> & {
  appointment?: Pick<Appointment, "start" | "durationMinutes" | "timezone" | "mode">;
};

export const CONTACT_COLLECTION = "contact_messages";

const isPermissionDenied = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: string }).code === "permission-denied";

/**
 * Public submit, usable without subscribing to the (owner-only) inbox.
 *
 * Meeting requests carry an `appointment` map and `type: "meeting"`. Until the
 * matching firestore.rules are deployed the server rejects that shape, so on
 * permission-denied the request is re-sent in the legacy shape (type "other",
 * the slot written into the message) instead of being lost.
 */
export async function submitContactMessage(data: ContactMessageInput): Promise<string | undefined> {
  if (!isFirebaseEnabled) return undefined;
  const [{ addDoc, collection }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  const col = collection(db, CONTACT_COLLECTION);
  const base = { status: "unread" as const, createdAt: Date.now() };

  let id: string;
  try {
    const appointment = data.appointment ? { ...data.appointment, status: "requested" as const } : undefined;
    id = (await addDoc(col, sanitizeDoc({ ...data, appointment, ...base }))).id;
  } catch (err) {
    if (!data.appointment || !isPermissionDenied(err)) throw err;
    const { appointment, ...rest } = data;
    id = (
      await addDoc(
        col,
        sanitizeDoc({
          ...rest,
          type: "other",
          message: `[Call request] ${appointmentSummary(appointment)}\n\n${rest.message}`.slice(0, 5000),
          ...base,
        }),
      )
    ).id;
  }

  void notifyOwner({
    kind: data.appointment ? "appointment" : "message",
    id,
    name: data.name,
    email: data.email,
    company: data.company,
    phone: data.phone,
    subject: data.subject,
    type: data.type,
    message: data.message,
    budget: data.budget,
    appointment: data.appointment,
    page: data.metadata?.page,
  });
  return id;
}

export function useContactMessages() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  // No remote source without Firebase — skip the loading state entirely.
  const [loading, setLoading] = useState(isFirebaseEnabled);

  useEffect(() => {
    if (!isFirebaseEnabled) {
      return;
    }

    let unsub: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const [{ collection, onSnapshot, doc: docRef, orderBy, query }, db] = await Promise.all([
          import("firebase/firestore"),
          getDb(),
        ]);
        if (cancelled) return;

        const q = query(collection(db, CONTACT_COLLECTION), orderBy("createdAt", "desc"));
        unsub = onSnapshot(q, (snap) => {
          setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ContactMessage)));
          setLoading(false);
        }, () => setLoading(false));
      } catch {
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  const submitMessage = submitContactMessage;

  const updateAppointment = async (id: string, current: Appointment, patch: Partial<Appointment>) => {
    if (!isFirebaseEnabled) return;
    const [{ updateDoc, doc: docRef }, db] = await Promise.all([
      import("firebase/firestore"),
      getDb(),
    ]);
    const next = { ...current, ...patch, updatedAt: Date.now() };
    await updateDoc(docRef(db, CONTACT_COLLECTION, id), sanitizeDoc({ appointment: next }));
    // Best effort: a failure here only means the slot stays visible to visitors.
    await syncBusySlot(id, next).catch(() => undefined);
  };

  const markRead = async (id: string) => {
    if (!isFirebaseEnabled) return;
    const [{ updateDoc, doc: docRef }, db] = await Promise.all([
      import("firebase/firestore"),
      getDb(),
    ]);
    return updateDoc(docRef(db, CONTACT_COLLECTION, id), { status: "read", readAt: Date.now() });
  };

  const markReplied = async (id: string) => {
    if (!isFirebaseEnabled) return;
    const [{ updateDoc, doc: docRef }, db] = await Promise.all([
      import("firebase/firestore"),
      getDb(),
    ]);
    return updateDoc(docRef(db, CONTACT_COLLECTION, id), { status: "replied", repliedAt: Date.now() });
  };

  const markStatus = async (id: string, status: MessageStatus) => {
    if (!isFirebaseEnabled) return;
    const [{ updateDoc, doc: docRef }, db] = await Promise.all([
      import("firebase/firestore"),
      getDb(),
    ]);
    return updateDoc(docRef(db, CONTACT_COLLECTION, id), { status });
  };

  const deleteMessage = async (id: string) => {
    if (!isFirebaseEnabled) return;
    const [{ deleteDoc, doc: docRef }, db] = await Promise.all([
      import("firebase/firestore"),
      getDb(),
    ]);
    return deleteDoc(docRef(db, CONTACT_COLLECTION, id));
  };

  const unreadCount = messages.filter((m) => m.status === "unread").length;

  const pendingAppointments = messages.filter(
    (m) => m.appointment && m.appointment.status === "requested" && m.status !== "spam" && m.status !== "archived",
  ).length;

  return {
    messages,
    loading,
    submitMessage,
    updateAppointment,
    markRead,
    markReplied,
    markStatus,
    deleteMessage,
    unreadCount,
    pendingAppointments,
  };
}
