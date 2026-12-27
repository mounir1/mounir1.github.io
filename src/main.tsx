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

// ── Lazy-init Firebase Analytics after the page is fully interactive ──────────
// The import is dynamic on purpose: `./lib/firebase` statically pulls in
// firebase/app + firebase/firestore (~380 kB), and a static import here would
// put that whole chunk on the landing page's critical path to ship a single
// analytics beacon that fires 3 seconds after `load` anyway.
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    setTimeout(() => {
      void import('./lib/firebase').then(({ initFirebaseAnalytics }) => {
        initFirebaseAnalytics();
      });
    }, 3000);
  }, { once: true });
}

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
