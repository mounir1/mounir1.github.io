import { useEffect, useState } from "react";
import { isFirebaseEnabled } from "@/lib/firebase-config";
import { loadFirestore } from "@/lib/firestore-sdk";
import { sanitizeDoc } from "@/utils/firestore-write";
import { POSTS_COLLECTION, sortPosts, type Post, type PostInput } from "@/lib/blog";

/**
 * Blog posts. Visitors query `published == true` only: firestore.rules lets
 * the public read published posts and nothing else, so drafts never leave
 * the database. A single equality filter uses Firestore's automatic index
 * (no composite index, see AGENTS.md decision 6); sorting is client-side.
 * The owner (adminMode) reads every post, drafts included.
 */
export function usePosts(adminMode = false, enabled = true) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(isFirebaseEnabled && enabled);

  useEffect(() => {
    if (!isFirebaseEnabled || !enabled) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      try {
        const [{ collection, onSnapshot, query, where }, db] = await loadFirestore();
        if (cancelled) return;
        const col = collection(db, POSTS_COLLECTION);
        unsub = onSnapshot(
          adminMode ? col : query(col, where("published", "==", true)),
          (snap) => {
            const all = snap.docs.map((d) => ({ tags: [], ...d.data(), id: d.id }) as Post);
            setPosts(sortPosts(all));
            setLoading(false);
          },
          () => setLoading(false),
        );
      } catch {
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [adminMode, enabled]);

  return { posts, loading };
}

export async function savePost(id: string | null, data: PostInput): Promise<string> {
  const [{ addDoc, collection, doc, updateDoc }, db] = await loadFirestore();
  const now = Date.now();
  const payload = { ...data, publishedAt: data.published ? data.publishedAt || now : data.publishedAt };
  if (id) {
    await updateDoc(doc(db, POSTS_COLLECTION, id), sanitizeDoc({ ...payload, updatedAt: now }));
    return id;
  }
  const ref = await addDoc(collection(db, POSTS_COLLECTION), sanitizeDoc({ ...payload, createdAt: now, updatedAt: now }));
  return ref.id;
}
