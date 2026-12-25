import { vi } from "vitest";

/**
 * A minimal stand-in for `loadFirestore()` shared by the resilience tests:
 * every onSnapshot listener is captured by collection (or doc) path so a test
 * can push documents, including malformed ones, or fail the listener the way
 * an unreachable Firestore does. Wire it with
 *
 *   vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: true, hasRequiredConfig: true }));
 *   vi.mock("@/lib/firestore-sdk", async () => ({
 *     loadFirestore: (await import("@/test/firestore-mock")).firestoreMock.load,
 *   }));
 *
 * and import `firestoreMock` in the test (same module instance).
 */
export type Listener = { next: (snap: unknown) => void; error: (err: unknown) => void };

function makeFirestoreMock() {
  const listeners = new Map<string, Listener>();
  const sdk = {
    collection: (_db: unknown, name: string) => ({ path: name }),
    doc: (_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` }),
    query: (ref: { path: string }) => ref,
    where: () => ({}),
    onSnapshot: (ref: { path: string }, next: Listener["next"], error: Listener["error"]) => {
      listeners.set(ref.path, { next, error });
      return () => listeners.delete(ref.path);
    },
    getDocs: vi.fn(async () => ({ empty: false, docs: [] })),
  };
  const get = (path: string) => {
    const l = listeners.get(path);
    if (!l) throw new Error(`no listener on ${path} (have: ${[...listeners.keys()].join(", ") || "none"})`);
    return l;
  };
  return {
    listeners,
    load: async () => [sdk, { __db: true }] as const,
    /** Deliver a collection snapshot. */
    emit(path: string, rows: Array<{ id: string; data: Record<string, unknown> }>) {
      get(path).next({ docs: rows.map((r) => ({ id: r.id, data: () => r.data })) });
    },
    /** Deliver a single-document snapshot. */
    emitDoc(path: string, data: Record<string, unknown> | undefined) {
      get(path).next({ exists: () => data !== undefined, data: () => data });
    },
    /** Fail the listener the way an unreachable Firestore or a rules denial does. */
    fail(path: string) {
      get(path).error(Object.assign(new Error("unavailable"), { code: "unavailable" }));
    },
  };
}

export const firestoreMock = makeFirestoreMock();
