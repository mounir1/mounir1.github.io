import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { Search } from "lucide-react";
import { isApplePlatform, isPaletteShortcut, openCommandPalette, OPEN_PALETTE_EVENT, type OpenPaletteDetail } from "@/lib/command-palette";
import type { CommandPaletteProps } from "./command-palette";

/**
 * Everything here ships eagerly and stays tiny: a keydown listener, an event
 * listener and a button. The palette UI (Radix Dialog, project and post data)
 * is a separate chunk imported on the first open, or warmed when the pointer
 * or focus reaches the search button. A failed import is not cached, so the
 * next attempt retries instead of breaking the navigation.
 */
type PaletteModule = { CommandPalette: ComponentType<CommandPaletteProps> };
let paletteModule: Promise<PaletteModule> | undefined;

function loadCommandPalette(): Promise<PaletteModule> {
  paletteModule ??= import("./command-palette").catch((err: unknown) => {
    paletteModule = undefined;
    throw err;
  });
  return paletteModule;
}

export function CommandPaletteHost() {
  const [Palette, setPalette] = useState<ComponentType<CommandPaletteProps> | null>(null);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const show = useCallback((from: HTMLElement | null) => {
    opener.current = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    loadCommandPalette()
      .then((m) => {
        setPalette(() => m.CommandPalette);
        setOpen(true);
      })
      .catch(() => {
        // Offline or a stale deploy: nothing to open; the next try re-fetches.
      });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPaletteShortcut(e)) return;
      e.preventDefault();
      if (openRef.current) setOpen(false);
      else show(null);
    };
    const onOpen = (e: Event) => show((e as CustomEvent<OpenPaletteDetail>).detail?.opener ?? null);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, [show]);

  if (!Palette) return null;
  return <Palette open={open} onOpenChange={setOpen} returnFocusTo={opener} />;
}

/**
 * Search button for the navigation; `compact` is the icon-only mobile form. The
 * full one shows from lg up only: between md and lg the nav has no room left.
 */
export function CommandPaletteButton({ compact = false }: { compact?: boolean }) {
  const [mod] = useState(() => (isApplePlatform() ? "⌘" : "Ctrl"));
  const warm = () => void loadCommandPalette().catch(() => {});
  return (
    <button
      type="button"
      onClick={(e) => openCommandPalette(e.currentTarget)}
      onPointerEnter={warm}
      onFocus={warm}
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      aria-label={`Search the site (${mod === "⌘" ? "⌘" : "Ctrl+"}K)`}
      className={
        compact
          ? "grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          : "hidden h-9 items-center gap-2 rounded-lg border border-border/60 bg-muted/30 pl-2.5 pr-1.5 text-sm lg:flex text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      }
    >
      <Search className="h-4 w-4" aria-hidden="true" />
      {!compact && (
        <kbd className="pointer-events-none rounded border border-border/70 bg-background/70 px-1.5 py-0.5 font-sans text-[11px] font-medium leading-none text-muted-foreground">
          {mod === "⌘" ? "⌘K" : "Ctrl K"}
        </kbd>
      )}
    </button>
  );
}
