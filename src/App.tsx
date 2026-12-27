import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { UpdateNotification } from "@/components/ui/update-notification";
import { lazy, Suspense } from "react";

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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,   // 5 min — data stays fresh
      gcTime:   10 * 60 * 1000,   // 10 min garbage-collect window
    },
  },
});

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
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
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </ThemeProvider>
);

export default App;
