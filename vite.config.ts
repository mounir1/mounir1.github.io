import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import type { Plugin } from "vite";
import { buildPostPages, fetchPublishedPosts, postSitemapEntries } from "./scripts/seo/blog-pages";
import { cardSpecs, writeOgCards } from "./scripts/og/og-images";
import {
  buildAdminPage,
  buildJsonLd,
  buildLlmsTxt,
  buildProjectPages,
  buildProjectsIndexPage,
  buildSitemap,
  buildTestimonialPage,
  fillRegion,
  renderFallbackHtml,
} from "./scripts/seo/seo-content";

/**
 * Generates the SEO surface from src/data: the crawler fallback inside #root,
 * the JSON-LD graph, and (build only) llms.txt + sitemap.xml in dist, which
 * overwrite the hand-kept copies in public/.
 */
function seoPlugin(): Plugin {
  let outDir = "dist";
  // ProjectPage is a lazy route: on a direct visit its chunk would only be
  // requested after the entry runs. The static project pages preload it.
  let projectPageChunks: string[] = [];
  let projectsIndexChunks: string[] = [];
  return {
    name: "portfolio-seo",
    generateBundle(_options, bundle) {
      const chunkOf = (file: string) => {
        const c = Object.values(bundle).find((c) => c.type === "chunk" && c.facadeModuleId?.replace(/\\/g, "/").endsWith(file));
        return c && c.type === "chunk" ? [c.fileName, ...c.imports] : [];
      };
      projectPageChunks = chunkOf("/src/pages/ProjectPage.tsx");
      projectsIndexChunks = chunkOf("/src/pages/ProjectsIndex.tsx");
    },
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml(html) {
      return fillRegion(fillRegion(html, "jsonld", buildJsonLd()), "fallback", renderFallbackHtml());
    },
    async closeBundle() {
      // Published blog posts (public Firestore read; [] when offline).
      const posts = process.env.SEO_SKIP_BLOG === "1" ? [] : await fetchPublishedPosts();
      // 1200×630 share cards (dist/og/), one per static page; the pages below point at them.
      const og = await writeOgCards(outDir, cardSpecs(posts));
      console.log(`[seo] ${og.files.length} share cards in ${og.ms} ms`);
      const postsTxt = posts.length
        ? `\n## Writing\n\n${posts.map((p) => `- [${p.title}](https://mounir1.github.io/blog/${p.slug}/): ${p.excerpt}`).join("\n")}\n`
        : "";
      writeFileSync(path.join(outDir, "llms.txt"), buildLlmsTxt() + postsTxt);
      writeFileSync(
        path.join(outDir, "sitemap.xml"),
        buildSitemap(new Date().toISOString().slice(0, 10), postSitemapEntries(posts)),
      );
      // Static per-project pages: GitHub Pages serves them with 200, so each
      // project is indexable with its own title, description and preview.
      const base = readFileSync(path.join(outDir, "index.html"), "utf8");
      const preloads = projectPageChunks.filter((f) => !base.includes(f));
      for (const page of buildProjectPages(base, preloads)) {
        const dir = path.join(outDir, page.path);
        mkdirSync(dir, { recursive: true });
        writeFileSync(path.join(dir, "index.html"), page.html);
      }
      // /projects/ is a real page (200 on a hard refresh), not the home page's #projects.
      const index = buildProjectsIndexPage(base, projectsIndexChunks.filter((f) => !base.includes(f)));
      mkdirSync(path.join(outDir, index.path), { recursive: true });
      writeFileSync(path.join(outDir, index.path, "index.html"), index.html);
      const baseForPosts = readFileSync(path.join(outDir, "index.html"), "utf8");
      for (const page of buildPostPages(baseForPosts, posts)) {
        const dir = path.join(outDir, page.path);
        mkdirSync(dir, { recursive: true });
        writeFileSync(path.join(dir, "index.html"), page.html);
      }
      mkdirSync(path.join(outDir, "admin"), { recursive: true });
      writeFileSync(path.join(outDir, "admin", "index.html"), buildAdminPage(base));
      mkdirSync(path.join(outDir, "testimonial"), { recursive: true });
      writeFileSync(path.join(outDir, "testimonial", "index.html"), buildTestimonialPage(base));
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    open: true,
    cors: true,
  },
  plugins: [react(), seoPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
    dedupe: ["react", "react-dom"],
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    minify: "terser",
    // es2022: class fields ship natively. At es2020 the transformer injected
    // defineProperty helpers shared with Firebase 12.19+, which pulled the
    // whole firebase-vendor chunk onto first paint (perf:critical-path FAIL).
    target: "es2022",
    reportCompressedSize: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // ─── Manual chunks ─────────────────────────────────────────────────
        // Key rule: ALL Firebase packages go into ONE chunk to prevent
        // circular chunk references that cause TDZ runtime crashes.
        // (@firebase/* packages have deep internal cross-references that
        // Rollup cannot safely split across separate async chunk boundaries.)
        manualChunks(id) {
          // ── React runtime (tiny, always first-loaded) ──────────────────
          if (
            id.includes("node_modules/react/") ||
            id.includes("node_modules/react-dom/") ||
            id.includes("node_modules/scheduler/")
          ) {
            return "react-vendor";
          }

          // ── React Router ───────────────────────────────────────────────
          if (
            id.includes("node_modules/react-router") ||
            id.includes("node_modules/@remix-run")
          ) {
            return "router-vendor";
          }

          // ── ALL Firebase in one chunk — prevents circular TDZ bug ──────
          // firebase/app, firebase/firestore, firebase/auth, firebase/storage,
          // firebase/analytics, @firebase/*, @firebase/firestore, etc.
          if (
            id.includes("node_modules/firebase/") ||
            id.includes("node_modules/@firebase/")
          ) {
            return "firebase-vendor";
          }

          // Radix UI is NOT grouped: each primitive goes with the component
          // that imports it, so admin-only dialogs, selects and sliders stay off
          // the first load (one shared radix chunk was 120 kB on every visit).
          if (id.includes("node_modules/@radix-ui")) {
            return undefined;
          }

          // Lucide is NOT grouped either: icons are per-file ESM modules, so
          // each one ships with the code that renders it. One icons-vendor
          // chunk put every admin icon on first paint (and pulled React in
          // with it, since a group captures its dependencies).
          if (id.includes("node_modules/lucide-react")) {
            return undefined;
          }

          // ── TanStack Query ─────────────────────────────────────────────
          if (id.includes("node_modules/@tanstack")) {
            return "query-vendor";
          }

          // ── Forms & validation ─────────────────────────────────────────
          if (
            id.includes("node_modules/react-hook-form") ||
            id.includes("node_modules/@hookform") ||
            id.includes("node_modules/zod")
          ) {
            return "forms-vendor";
          }

          // ── Utility / styling ──────────────────────────────────────────
          if (
            id.includes("node_modules/clsx") ||
            id.includes("node_modules/class-variance-authority") ||
            id.includes("node_modules/tailwind-merge")
          ) {
            return "utils-vendor";
          }

          // ── Theming ────────────────────────────────────────────────────
          if (id.includes("node_modules/next-themes")) {
            return "theming-vendor";
          }

          // No catch-all vendor group: one "misc-vendor" captured react-dom
          // (a group takes its modules' dependencies with it) next to
          // floating-ui, react-remove-scroll and tslib that only lazy dialogs
          // use, all on first paint. Everything else splits with its importer.
          // App code splits naturally per route via React.lazy()
        },

        chunkFileNames: "assets/js/[name]-[hash].js",
        entryFileNames: "assets/js/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          const name = assetInfo.name ?? "";
          const ext = name.split(".").pop() ?? "";
          if (/png|jpe?g|svg|gif|tiff|bmp|ico|webp/i.test(ext)) {
            return "assets/images/[name]-[hash][extname]";
          }
          if (/css/i.test(ext)) {
            return "assets/css/[name]-[hash][extname]";
          }
          return "assets/[name]-[hash][extname]";
        },
      },
    },
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: [
          "console.log",
          "console.warn",
          "console.info",
          "console.debug",
        ],
        passes: 2,
        dead_code: true,
        unused: true,
        // Prevent Terser from reordering declarations in ways that
        // interact badly with Rollup chunk ordering
        sequences: false,
      },
      mangle: { safari10: true },
      format: { comments: false },
    },
    commonjsOptions: {
      transformMixedEsModules: true,
      // Ensure CommonJS modules inside Firebase are handled correctly
      include: [/node_modules/],
    },
    cssCodeSplit: true,
    assetsInlineLimit: 4096,
  },
  // Ensure Vite pre-bundles firebase properly in dev
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-router-dom",
      "react-hook-form",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-tooltip",
      "@radix-ui/react-tabs",
      "@radix-ui/react-select",
      "lucide-react",
      "clsx",
      "class-variance-authority",
      "tailwind-merge",
      "next-themes",
      "@tanstack/react-query",
    ],
    exclude: ["@firebase/app-check"],
  },
  base: "/",
  // Vite 8 minifies/transforms with Oxc (Rolldown), not esbuild. The old
  // `esbuild: { legalComments, target }` block was silently *ignored* — Vite
  // warns that oxc wins whenever both are set, so the comment policy it
  // expressed was never actually applied. `build.target` already covers the
  // syntax level, and Vite strips comments by default, so the block is gone
  // rather than translated: carrying dead config that reads as if it does
  // something is worse than not having it.
  css: {
    devSourcemap: mode !== "production",
  },
}));
