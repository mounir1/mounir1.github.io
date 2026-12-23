import { confirmAction } from "@/components/admin/confirm-store";

/**
 * Unsaved-changes registry for the admin. Forms report whether they hold
 * edits; the shell asks before switching tabs and the browser warns before
 * the page is closed or reloaded while anything is dirty.
 */
const dirty = new Set<string>();

function onBeforeUnload(e: BeforeUnloadEvent) {
  e.preventDefault();
  // Legacy browsers need returnValue set to show the prompt.
  e.returnValue = "";
}

export function setDirty(key: string, isDirty: boolean): void {
  const before = dirty.size;
  if (isDirty) dirty.add(key);
  else dirty.delete(key);
  if (before === 0 && dirty.size > 0) window.addEventListener("beforeunload", onBeforeUnload);
  if (before > 0 && dirty.size === 0) window.removeEventListener("beforeunload", onBeforeUnload);
}

export function hasUnsavedChanges(): boolean {
  return dirty.size > 0;
}

export function confirmDiscard(): Promise<boolean> {
  return confirmAction({
    title: "Discard unsaved changes?",
    description: "You have edits that are not saved yet. They will be lost.",
    confirmLabel: "Discard changes",
    destructive: true,
  });
}

/** Clears every entry; used when the user has already agreed to discard. */
export function clearDirty(): void {
  for (const k of [...dirty]) setDirty(k, false);
}
