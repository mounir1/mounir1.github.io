import { revealAllSections } from "@/components/ui/deferred-section";
import { scrollBehavior } from "@/lib/scroll";

/**
 * Scrolls to a landing-page section that may not be mounted yet: reveal every
 * DeferredSection, wait until the target holds a heading (placeholders and
 * skeletons have none), scroll, then correct once if content loading in above
 * it pushed it away. Gives up after 5 s or when the visitor scrolls.
 */
export function scrollToSectionWhenReady(id: string): () => void {
  revealAllSections();
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  window.addEventListener("wheel", stop, { once: true, passive: true });
  window.addEventListener("touchstart", stop, { once: true, passive: true });
  const deadline = Date.now() + 5000;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const tick = () => {
    if (stopped || Date.now() > deadline) return;
    const el = document.getElementById(id);
    if (el && el.querySelector("h1, h2, h3")) {
      el.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      timers.push(
        setTimeout(() => {
          const top = document.getElementById(id)?.getBoundingClientRect().top ?? 0;
          if (!stopped && Math.abs(top) > 120) document.getElementById(id)?.scrollIntoView({ block: "start" });
        }, 1200),
      );
      return;
    }
    timers.push(setTimeout(tick, 100));
  };
  timers.push(setTimeout(tick, 0));

  return () => {
    stop();
    timers.forEach(clearTimeout);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
  };
}
