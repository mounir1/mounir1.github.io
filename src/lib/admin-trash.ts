import { useEffect, useState } from "react";
import { getDb } from "@/lib/firestore-client";
import { sanitizeDoc } from "@/utils/firestore-write";

/**
 * Restorable deletes for admin content. A deleted document is copied, with its
 * original id, into the owner-only `admin_trash` collection and then removed,
 * so the public hooks never see it and "Restore" puts it back unchanged.
 */
export const TRASH_COLLECTION = "admin_trash";
export const TRASH_RETENTION_DAYS = 30;

export interface TrashEntry {
  id: string;
  collection: string;
  docId: string;
  label: string;
  data: Record<string, unknown>;
  deletedAt: number;
}

export class TrashUnavailableError extends Error {
  constructor() {
    super("Trash is not available yet (deploy firestore.rules).");
  }
}

const trashId = (collection: string, docId: string) => `${collection}__${docId}`;
const isPermissionDenied = (err: unknown) => (err as { code?: string })?.code === "permission-denied";

export async function moveToTrash(collection: string, docId: string, label: string): Promise<string> {
  const [{ doc, getDoc, setDoc, deleteDoc }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  const snap = await getDoc(doc(db, collection, docId));
  if (!snap.exists()) throw new Error("Already deleted.");
  const id = trashId(collection, docId);
  try {
    await setDoc(
      doc(db, TRASH_COLLECTION, id),
      sanitizeDoc({ collection, docId, label, data: snap.data(), deletedAt: Date.now() }),
    );
  } catch (err) {
    if (isPermissionDenied(err)) throw new TrashUnavailableError();
    throw err;
  }
  await deleteDoc(doc(db, collection, docId));
  return id;
}

export async function restoreFromTrash(id: string): Promise<void> {
  const [{ doc, getDoc, setDoc, deleteDoc }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  const snap = await getDoc(doc(db, TRASH_COLLECTION, id));
  if (!snap.exists()) throw new Error("Nothing to restore.");
  const entry = snap.data() as Omit<TrashEntry, "id">;
  await setDoc(doc(db, entry.collection, entry.docId), entry.data);
  await deleteDoc(doc(db, TRASH_COLLECTION, id));
}

export async function purgeFromTrash(id: string): Promise<void> {
  const [{ doc, deleteDoc }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  await deleteDoc(doc(db, TRASH_COLLECTION, id));
}

export async function deletePermanently(collection: string, docId: string): Promise<void> {
  const [{ doc, deleteDoc }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  await deleteDoc(doc(db, collection, docId));
}

export function useTrash() {
  const [entries, setEntries] = useState<TrashEntry[]>([]);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const [{ collection, onSnapshot }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
      if (cancelled) return;
      unsub = onSnapshot(
        collection(db, TRASH_COLLECTION),
        (snap) =>
          setEntries(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<TrashEntry, "id">) }))
              .sort((a, b) => b.deletedAt - a.deletedAt),
          ),
        () => setAvailable(false),
      );
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  return { entries, available };
}
