import { getDb } from "@/lib/firestore-client";

/** Downloads every document of the given collections as one JSON file, ids included. */
export async function downloadBackup(collections: string[], label = "backup"): Promise<number> {
  const [{ collection, getDocs }, db] = await Promise.all([import("firebase/firestore"), getDb()]);
  const out: Record<string, Array<Record<string, unknown>>> = {};
  let total = 0;
  for (const name of collections) {
    const snap = await getDocs(collection(db, name));
    out[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    total += snap.size;
  }
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), collections: out }, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `portfolio-${label}-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return total;
}
