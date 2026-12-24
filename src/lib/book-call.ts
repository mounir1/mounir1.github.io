import { revealAllSections } from "@/components/ui/deferred-section";
import { track } from "@/lib/track";
import { scrollBehavior } from "@/lib/scroll";

/**
 * "Book a call" entry points (hero button, the shareable /#book link) select the
 * meeting form in the contact section, which is lazy and may not exist yet. A
 * pending flag covers the not-yet-mounted case; the event covers the mounted one.
 */
export const BOOK_CALL_EVENT = "portfolio:book-call";
let pending = false;

export function consumeBookCallRequest(): boolean {
  const hit = pending || (typeof window !== "undefined" && window.location.hash === "#book");
  pending = false;
  return hit;
}

export function requestBookCall(source = "unknown"): void {
  track("book_call_open", { source });
  pending = true;
  window.dispatchEvent(new Event(BOOK_CALL_EVENT));
  revealAllSections();
  const started = Date.now();
  const tryScroll = () => {
    const target = document.getElementById("book");
    if (target) {
      target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      return;
    }
    if (Date.now() - started < 4000) setTimeout(tryScroll, 120);
  };
  requestAnimationFrame(tryScroll);
}
