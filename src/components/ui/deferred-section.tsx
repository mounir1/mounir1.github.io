import { useEffect, useRef, useState, type ReactNode } from "react";
import { APP_PAINTED_EVENT } from "@/lib/app-painted";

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
    // Start observing only once the page has painted: on a phone the first
    // section sits inside the 1000 px margin, so it used to fetch and render
    // its chunk in the middle of the hero's paint and delay the LCP text.
    const el = ref.current;
    const observe = () => {
      if (el) io.observe(el);
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (window.__appPainted) observe();
    else {
      window.addEventListener(APP_PAINTED_EVENT, observe, { once: true });
      timer = setTimeout(observe, 3000);
    }
    return () => {
      window.removeEventListener(REVEAL_ALL, reveal);
      window.removeEventListener(APP_PAINTED_EVENT, observe);
      if (timer !== undefined) clearTimeout(timer);
      io.disconnect();
    };
  }, [show]);

  if (show) return <>{children}</>;
  return <div ref={ref} id={id} style={{ minHeight }} aria-hidden="true" />;
}

/**
 * The browser jumps to a #hash before lazily loaded sections exist, so a deep
 * link such as /#skills used to stay at the top of the page. Wait until the
 * target holds real content (a heading; placeholders and skeletons have none),
 * then scroll to it once. Gives up after 6 s or on user scroll input.
 */
export function scrollToHashWhenReady(): () => void {
  const hash = window.location.hash;
  if (hash.length < 2) return () => {};
  try {
    document.querySelector(hash);
  } catch {
    return () => {}; // not a valid selector, e.g. #/route
  }

  let stopped = false;
  const stop = () => { stopped = true; };
  window.addEventListener("wheel", stop, { once: true, passive: true });
  window.addEventListener("touchstart", stop, { once: true, passive: true });
  const deadline = Date.now() + 6000;
  const tick = () => {
    if (stopped || Date.now() > deadline) return;
    const el = document.querySelector(hash);
    if (el && el.querySelector("h1, h2, h3")) {
      el.scrollIntoView();
      return;
    }
    setTimeout(tick, 150);
  };
  tick();
  return () => {
    stop();
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
  };
}
