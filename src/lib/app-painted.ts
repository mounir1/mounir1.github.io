/**
 * "The page the visitor asked for has painted." Third-party scripts (gtag,
 * AdSense: see index.html) and the Firebase chunk wait for this plus an idle
 * slot. window `load` is too early a signal: lazy route chunks are not part
 * of it, so it fired before the home page's own code had even been
 * requested, and everything deferred "after load" still raced the hero.
 */
export const APP_PAINTED_EVENT = "app:painted";

export function markAppPainted(): void {
  if (window.__appPainted) return;
  // Two frames: the first schedules after React commits, the second after paint.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      window.__appPainted = true;
      window.dispatchEvent(new Event(APP_PAINTED_EVENT));
    }),
  );
}

/** Resolves once the app has painted (or after `fallbackMs`, so nothing waits forever). */
export function whenAppPainted(fallbackMs = 6000): Promise<void> {
  if (typeof window === "undefined" || window.__appPainted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, fallbackMs);
    window.addEventListener(APP_PAINTED_EVENT, done, { once: true });
  });
}
