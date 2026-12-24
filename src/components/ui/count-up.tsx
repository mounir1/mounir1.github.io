import { useEffect, useRef } from "react";

/**
 * A number that counts up once when it first scrolls into view. The final
 * value is rendered from the start (crawlers, screen readers, no-JS and
 * reduced motion all get the real number); the animation only rewrites the
 * text node, so React never re-renders and tabular digits keep the width fixed.
 */
export function CountUp({ value, suffix = "", durationMs = 1100, className }: { value: number; suffix?: string; durationMs?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !Number.isFinite(value) || value <= 0) return;
    if (!("IntersectionObserver" in window) || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = `${Math.round(value * eased)}${suffix}`;
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = `${value}${suffix}`;
    };
  }, [value, suffix, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className ?? ""}`} aria-label={`${value}${suffix}`}>
      {value}
      {suffix}
    </span>
  );
}
