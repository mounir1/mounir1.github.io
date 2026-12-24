import type { Firestore } from "firebase/firestore";

/**
 * Lazily-initialised Firestore handle.
 *
 * `@/lib/firebase` statically imports `firebase/app` + `firebase/firestore`, so
 * every module that touched it — including the public hooks used above the fold —
 * pulled the whole 380 kB firebase-vendor chunk into the entry graph. Nothing on
 * the landing page needs a database connection to render: the hooks ship seed
 * data and only *subscribe* inside an effect, so the connection can wait until
 * after first paint.
 *
 * The config flags (`isFirebaseEnabled`, `hasRequiredConfig`) are still imported
 * eagerly, because they are cheap pure booleans and the hooks must decide
 * synchronously whether to render seed data or a loading state.
 */
import { whenAppPainted } from "@/lib/app-painted";

let dbPromise: Promise<Firestore> | null = null;

/**
 * Public pages paint from seed data, so the ~200 kB firebase-vendor chunk
 * waits until the page has painted (lib/app-painted) plus an idle slot
 * instead of competing with the first render and the LCP text. The admin needs data immediately; tests and
 * SSR have no load event to wait for.
 */
async function whenPageSettled(): Promise<void> {
  if (typeof window === "undefined" || import.meta.env.MODE === "test") return;
  if (window.location.pathname.startsWith("/admin")) return;
  await whenAppPainted();
  await new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout: 1500 });
    else setTimeout(resolve, 200);
  });
}

export function getDb(): Promise<Firestore> {
  if (!dbPromise) {
    dbPromise = whenPageSettled().then(() => import("@/lib/firebase")).then(({ db }) => {
      if (!db) throw new Error("Firestore is not available (Firebase disabled or misconfigured)");
      return db;
    });
  }
  return dbPromise;
}

/** Test seam — drops the memoised promise so a fresh import is attempted. */
export function resetDbForTests(): void {
  dbPromise = null;
}
