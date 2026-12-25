/**
 * The eager half of the command palette: the open event and the shortcut test.
 * The palette UI is a lazy chunk (components/command-palette/command-palette.tsx)
 * fetched on first open; keep anything it alone needs out of this file.
 */
export const OPEN_PALETTE_EVENT = "portfolio:open-palette";

export interface OpenPaletteDetail {
  opener: HTMLElement | null;
}

export function openCommandPalette(opener: HTMLElement | null = null): void {
  window.dispatchEvent(new CustomEvent<OpenPaletteDetail>(OPEN_PALETTE_EVENT, { detail: { opener } }));
}

export function isPaletteShortcut(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">): boolean {
  return (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k";
}

export function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || nav.userAgent);
}
