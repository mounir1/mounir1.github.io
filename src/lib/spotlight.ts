/**
 * Pointer-following glow on any element with the `spotlight` class (styles in
 * index.css). One delegated, passive listener for the whole page, throttled to
 * one write per animation frame, and only CSS custom properties are written,
 * so it never causes layout. Skipped on touch screens and with reduced motion.
 */
let started = false;

export function startSpotlight(): () => void {
  if (started || typeof window === "undefined") return () => {};
  const mq = window.matchMedia?.("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  if (!mq?.matches) return () => {};
  started = true;

  let frame = 0;
  let last: PointerEvent | null = null;
  const apply = () => {
    frame = 0;
    const e = last;
    if (!e) return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(".spotlight");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const onMove = (e: PointerEvent) => {
    last = e;
    if (!frame) frame = requestAnimationFrame(apply);
  };
  document.addEventListener("pointermove", onMove, { passive: true });
  return () => {
    started = false;
    document.removeEventListener("pointermove", onMove);
    cancelAnimationFrame(frame);
  };
}
