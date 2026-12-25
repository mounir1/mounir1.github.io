import { useEffect } from "react";

/**
 * One-shot "open this item" hand-off between admin tabs. The Overview's
 * Content health card sets it just before switching tabs; the target tab
 * mounts, waits for its data, and opens that item's editor once. Module
 * state, not React context: the tabs are siblings that never mount together
 * (Radix unmounts inactive panels), and the request is consumed on first read.
 */
let pending: { tab: string; itemId: string } | null = null;

export function requestAdminFocus(tab: string, itemId: string): void {
  pending = { tab, itemId };
}

export function clearAdminFocus(): void {
  pending = null;
}

/** The pending item id for `tab`, consumed; null when there is none. */
export function takeAdminFocus(tab: string): string | null {
  if (pending?.tab !== tab) return null;
  const { itemId } = pending;
  pending = null;
  return itemId;
}

export function peekAdminFocus(tab: string): string | null {
  return pending?.tab === tab ? pending.itemId : null;
}

/**
 * Opens the requested item once `items` has loaded. `open` is called at most
 * once per request; an id that no longer exists is dropped silently.
 */
export function useAdminFocus<T extends { id: string }>(
  tab: string,
  items: T[],
  loading: boolean,
  open: (item: T) => void,
): void {
  useEffect(() => {
    if (loading) return;
    const id = peekAdminFocus(tab);
    if (!id) return;
    const item = items.find((i) => i.id === id);
    // Wait for the list to arrive: an empty first snapshot is not "missing".
    if (!item && items.length === 0) return;
    takeAdminFocus(tab);
    if (item) open(item);
    // `open` is a fresh closure each render; the effect only needs the data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, items, loading]);
}
