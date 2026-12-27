import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { preloadProjectPage, preloadProjectsIndex } from './lib/route-preload';
import './index.css';
import { ErrorBoundary } from './components/ui/error-boundary';
import { isServiceWorkerDisableRequested, purgeServiceWorker } from './utils/sw-registration';

// ── Service worker escape hatch ─────────────────────────────────────────────
// Runs before anything else mounts: `/?sw=off` must work even when the app is
// too broken to render, which is exactly the case it exists for.
if (typeof window !== 'undefined' && isServiceWorkerDisableRequested(window.location.href)) {
  void purgeServiceWorker().finally(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('sw');
    window.location.replace(url.toString());
  });
}

// Analytics: gtag.js in index.html (after app:painted) is the only tracker.
// Firebase Analytics used to start here too, 3 s after load, with the SAME
// measurement ID: a second GA client on one property (risking double
// page_view counts), plus firebase/analytics and firebaseinstallations calls
// on every visit. Removed 2026-12-27; do not re-add getAnalytics alongside gtag.

// ── Mount ─────────────────────────────────────────────────────────────────────
const mount = () =>
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );

// A static project page (dist/projects/<slug>/index.html) already shows its
// content as plain HTML. Mounting before the route chunk is in would swap it
// for the Suspense spinner, and the real text would paint only after a second
// round trip (LCP 3.4 s on mobile). The chunk is modulepreloaded, so waiting
// for it costs almost nothing; if it fails, mount anyway and let the router
// show its error state.
// Only when this document IS a static project page: an unknown slug arrives
// via 404.html -> the home document with the path restored, and holding that
// back would show the home page's static content until the chunk loads.
const canonical =
  typeof document !== 'undefined' ? document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? '' : '';
if (/\/projects\/[^/]+\/$/.test(canonical)) {
  void preloadProjectPage().then(mount, mount);
} else if (/\/projects\/$/.test(canonical)) {
  void preloadProjectsIndex().then(mount, mount);
} else {
  mount();
}
