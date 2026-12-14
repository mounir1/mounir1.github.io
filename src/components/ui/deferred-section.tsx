import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Mounts a below-the-fold section only when it nears the viewport, or when
 * revealAllSections() runs (browser idle after load, or a nav click). The
 * landing page used to render ~1,800 elements up front, which cost over a
 * second of main-thread work on a mid-range phone before the page settled.
 *
 * The placeholder keeps the section id, so anchors and the nav still find it.
 */
const REVEAL_ALL = "portfolio:reveal-all";
let revealedAll = false;

export function revealAllSections(): void {
  if (revealedAll) return;
  revealedAll = true;
  window.dispatchEvent(new Event(REVEAL_ALL));
}

/** Reveal everything once the page has loaded and the browser is idle. */
export function revealAllWhenIdle(): () => void {
  let idleId: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(revealAllSections, { timeout: 4000 });
    } else {
      timer = setTimeout(revealAllSections, 2000);
    }
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idleId !== undefined) window.cancelIdleCallback(idleId);
    if (timer !== undefined) clearTimeout(timer);
  };
}

function shouldRenderImmediately(): boolean {
  return (
    revealedAll ||
    typeof window === "undefined" ||
    !("IntersectionObserver" in window) ||
    // Deep link to a section: everything above it must exist to land right.
    window.location.hash.length > 1
  );
}

export function DeferredSection({
  id,
  children,
  minHeight = "70vh",
}: {
  id: string;
  children: ReactNode;
  minHeight?: string;
}) {
  const [show, setShow] = useState(shouldRenderImmediately);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (show) return;
    const reveal = () => setShow(true);
    window.addEventListener(REVEAL_ALL, reveal);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) reveal();
      },
      { rootMargin: "1000px 0px" },
    );
    if (ref.current) io.observe(ref.current);
    return () => {
      window.removeEventListener(REVEAL_ALL, reveal);
      io.disconnect();
    };
  }, [show]);

  if (show) return <>{children}</>;
  return <div ref={ref} id={id} style={{ minHeight }} aria-hidden="true" />;
}
