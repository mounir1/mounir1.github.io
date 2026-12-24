import type { Firestore } from "firebase/firestore";
import { getDb } from "@/lib/firestore-client";

/**
 * The Firestore SDK and the db handle, in that order — the one way hooks and
 * admin helpers should reach Firestore. It awaits getDb() FIRST: getDb() is
 * what waits for the page to paint, and the SDK import lives in the same
 * ~200 kB firebase-vendor chunk, so importing it in parallel (the old
 * Promise.all pattern) downloaded the chunk before the hero had painted.
 */
export async function loadFirestore(): Promise<[typeof import("firebase/firestore"), Firestore]> {
  const db = await getDb();
  return [await import("firebase/firestore"), db];
}
