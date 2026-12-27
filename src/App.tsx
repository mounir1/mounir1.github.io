import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { UpdateNotification } from "@/components/ui/update-notification";
import { lazy, Suspense, useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { whenAppPainted } from "@/lib/app-painted";

// ── Lazy-loaded pages (code-split at each route boundary) ─────────────────────
// Home is the landing route for almost every visit: imported eagerly so its
// code loads with the entry instead of as a second round trip.
import Index from "./pages/Index";
import { preloadProjectPage, preloadProjectsIndex } from "./lib/route-preload";
const Admin    = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));
// main.tsx starts this before mounting on /projects/* (lib/route-preload.ts).
const ProjectPage = lazy(preloadProjectPage);
const ProjectsIndex = lazy(preloadProjectsIndex);
const BlogPost = lazy(() => import("./pages/BlogPost"));
// Unlisted: the owner sends this link to clients (Admin → Testimonials).
const TestimonialRequest = lazy(() => import("./pages/TestimonialRequest"));

const Toaster = lazy(() => import("@/components/ui/toaster").then((m) => ({ default: m.Toaster })));

// The Radix toast stack is only needed once something shows a toast (the
// command palette, the admin), so it stays off the first-paint bundle: it
// mounts after the page has painted, or at once if a toast is raised earlier
// (use-toast keeps the queue until the Toaster subscribes).
function DeferredToaster() {
  const { toasts } = useToast();
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    let live = true;
    void whenAppPainted().then(() => {
      if (live) setPainted(true);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!painted && toasts.length === 0) return null;
  return (
    <Suspense fallback={null}>
      <Toaster />
    </Suspense>
  );
}

// ── Lightweight full-screen loading skeleton ──────────────────────────────────
function PageLoader() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full border-4 border-primary/30 border-t-primary animate-spin" />
        <p className="text-sm text-muted-foreground animate-pulse">Loading…</p>
      </div>
    </div>
  );
}

// No QueryClientProvider / TooltipProvider: nothing calls useQuery and no
// Radix Tooltip is rendered, so both only added ~45 kB (raw) to first paint.
const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
    <ErrorBoundary>
      <DeferredToaster />
      {/* Registers the service worker (production only) and shows an
          "Update available" prompt when a new deploy is waiting. */}
      <UpdateNotification />
      {/* react-router-dom v7.18+: both v7_startTransition and v7_relativeSplatPath
          are now the default behavior — the `future` flag prop was removed. */}
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/"      element={<Index />} />
            <Route path="/admin" element={<Admin />} />
            {/* Matches /projects and /projects/ (React Router ignores a trailing slash). */}
            <Route path="/projects" element={<ProjectsIndex />} />
            <Route path="/projects/:slug" element={<ProjectPage />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/testimonial" element={<TestimonialRequest />} />
            <Route path="*"      element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  </ThemeProvider>
);

export default App;
