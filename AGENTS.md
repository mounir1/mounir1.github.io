# AGENTS.md

> Project guide for AI coding agents (and human contributors) working on this repository.

## Project Overview

Personal portfolio website for Mounir Abderrahmani — a production SPA built with
React 18 + TypeScript + Vite, backed by Firebase (Auth + Firestore) with an
admin dashboard for dynamic content management. Deployed to GitHub Pages via
GitHub Actions at [mounir1.github.io](https://mounir1.github.io).

## Essential Commands

```bash
npm run dev          # Start dev server (localhost:8080)
npm run build        # Production build -> dist/
npm run type-check   # TypeScript validation (tsc --build tsconfig.json)
npm run lint         # ESLint check
npm run lint:fix     # ESLint auto-fix
npm test             # Vitest suite (jsdom + Testing Library), ~250 tests
npm run test:rules   # Firestore rules against the emulator (needs Java 21; port 8187)
npm run test:e2e     # Browser smoke tests of dist/ (run a build first; puppeteer-core + installed Chrome)
node scripts/check-links.mjs # Probe every link in the live Firestore data
npm run test:coverage # Vitest with v8 coverage (lib/hooks/data)
npm run perf:critical-path # Sizes the first-paint bundle; fails if firebase-vendor is on it
node scripts/a11y-audit.mjs # Headless WCAG AA check of dist/ in both themes (contrast, names, 24px targets, headings, focus); --width 375, --paths
npm run assets:images # Regenerate profile.webp, og-image.jpg, brand marks and project card images (see decision 11)
npm run assets:favicons # Regenerate the favicon PNG set + favicon.ico
npm run preview      # Preview production build locally
npm run clean        # Remove dist/ and Vite cache
npm run analyze      # Bundle size analysis
npm run finalize     # Release gate: required files + type-check + lint + tests
```

**Always run before committing:** `npm run lint && npm run type-check && npm test && npm run build`
(then `npm run test:e2e` and `node scripts/measure-critical-path.mjs`). `tsc --build`
caches: when a test file's types matter, also run `npx tsc -p tsconfig.app.json --noEmit`
(a cached build once passed locally and failed CI).

**npm on this machine:** the global npm 12 does not support Node 24.6. `npm install`
exits 5 with no message and `npm run` can hang. Run the tools directly
(`npx eslint .`, `npx tsc …`, `npx vitest run`, `npx vite build`) and install with an
npm 11 CLI (`npm pack npm@11`, then `node package/bin/npm-cli.js install`) until Node is
upgraded to ≥ 24.15.
(or `npm run finalize` for the first three).

## Pushing from this machine (port 22 is blocked)

`git fetch`/`git push` against `git@github.com:...` **hang indefinitely** on this
network: outbound SSH to port 22 never completes, and `core.sshCommand` is set
to a quiet `ssh` that suppresses the reason, so git only reports "Could not read
from remote repository". Two things are needed:

```bash
# 1. use GitHub's port-443 endpoint, 2. bypass the configured ssh command
export GIT_SSH_COMMAND='ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=8'
git push ssh://git@ssh.github.com:443/mounir1/mounir1.github.io.git <branch>
```

`ssh -T -p 443 git@ssh.github.com` is the quick reachability probe (it should
answer `Hi mounir1!`). Pushes are slow enough here to exceed a shell read
timeout, so run long ones detached and poll the log rather than blocking.

`gh` needs no SSH, but its **active account is `mabderrahmani-hotech`, not the
repo owner** — always scope PRs explicitly, or `gh` will 403:

```powershell
$env:GH_TOKEN = gh auth token -u mounir1
gh pr create --repo mounir1/mounir1.github.io --base main --head <branch> ...
```

## CI/CD Pipeline

| Workflow | File | Trigger | Purpose |
|----------|------|---------|---------|
| **CI** | `.github/workflows/ci.yml` | push/PR to `main` or `master` | Lint + type-check + build quality gate |
| **Deploy** | `.github/workflows/deploy.yml` | `workflow_run` on CI success (main only) | Build + deploy to GitHub Pages (`gh-pages` branch) |
| **Link health** | `.github/workflows/link-check.yml` | Mondays 06:17 UTC + manual | `scripts/check-links.mjs` on live data; a failure emails the owner |

**Pipeline flow:** `push` → CI (lint, type-check, unit tests, Firestore rules tests, build, e2e smoke tests) → [if `main` & CI green] → Deploy to Pages

**Telegram notifier** (`workers/telegram-notify`, Cloudflare Worker, deployed separately with
`npx wrangler deploy`): live at `portfolio-telegram-notify.mounir-webdev.workers.dev`, bot
@mabportfoliobot. The site posts to it via `VITE_NOTIFY_URL`. Its token, chat id and webhook
secret are Worker secrets only; never put them in the repo or in Firestore. Admin → Settings
shows its status and sends a test ping. Two crons run in the Worker: a reminder 1 h before each
confirmed call (every 15 min) and an 08:00 Algiers digest, both read from the public `busy_slots`
mirror (start + length only), so the Worker holds no Firebase credentials.

Dependabot runs weekly (see `.github/dependabot.yml`) — groups Radix/ESLint/types, blocks major bumps of react/firebase/vite.

## Branch Strategy

| Branch | Role | Status |
|--------|------|--------|
| `main` | **Canonical default branch** | Active development, deploys to Pages |
| `master` | Backup snapshot of `main` | **Manual** force-sync — no automation |
| `gh-pages` | Built site output | Auto-managed by Deploy workflow |

- **Never commit directly to `main`.** Create a feature branch, open a PR.
- PRs must pass CI (lint + type-check + test + build) before merge.
- `master` is a safety net only — do not develop on it. **Nothing syncs it
  automatically**: there is no workflow keeping it current, so it silently goes
  stale after every merge. Re-sync explicitly with
  `git push --force ssh://git@ssh.github.com:443/mounir1/mounir1.github.io.git main:master`,
  after confirming its head is an ancestor of `main`
  (`git merge-base --is-ancestor <master-sha> main`) so nothing unique is lost.
  (This was documented as automatic but was not: `master` sat at the session-9
  commit `e5ffceaf` while `main` advanced four commits, until 2026-09-29.)

**Branch hygiene:** run `git fetch --prune` before creating branches, and delete
a feature branch once its PR merges (`gh pr merge --squash --delete-branch`).
Stale branches accumulate silently and make `git branch -vv` useless for triage.
Before deleting a branch that is not fully merged, check for unique work with
`git log --oneline main..<branch>`. If it holds anything worth keeping, preserve
it as an annotated tag first (`archive/<name>`) and push the tag — tags keep the
commits reachable, a deleted branch does not.

## Tech Stack

- **Framework:** React 18 + TypeScript 5.8 + Vite 8 (Rolldown)
- **UI:** shadcn/ui + Radix UI + Tailwind CSS 3
- **Backend:** Firebase (Auth + Firestore + Analytics)
- **State:** React hooks over Firestore snapshots (no React Query: it was installed but never used, see decision 1b)
- **Routing:** React Router DOM v7
- **Forms:** React Hook Form + Zod validation

## Architecture

```
src/
├── App.tsx                  # Root: ThemeProvider + Router (+ deferred Toaster)
├── main.tsx                 # Entry point
├── components/
│   ├── admin/               # Admin dashboard components
│   │   └── tabs/            # Admin tab panels (Projects, Skills, etc.)
│   ├── sections/            # Public site sections (Hero, Projects, Contact...)
│   └── ui/                  # shadcn/ui primitives
├── hooks/                   # Data hooks (seed data + Firestore subscription) (useProjects, useSkills, etc.)
├── lib/services/            # External API services (brandfetch)
├── pages/                   # Route-level pages (Index, Admin)
├── utils/                   # SW registration, DB uploader
└── data/                    # Seed data for Firestore collections
```

### Key Architectural Decisions

1. **Firebase single-chunk rule** — ALL `firebase/*` and `@firebase/*` packages
   are bundled into ONE chunk (`firebase-vendor`). Splitting them causes circular
   TDZ runtime crashes due to deep internal cross-references. See
   `vite.config.ts` manualChunks.

1a. **Firebase is off the landing page's critical path** — the single-chunk rule
   says firebase must be *one* chunk, not that it must be an *eager* one. Public
   hooks used above the fold (`useLinks`, `useProjects`, `useSettings`,
   `useSkills`, `useExperience`, `useTestimonials`, `useUpcoming`,
   `useContactMessages`) must NOT statically import `@/lib/firebase`: that put
   the whole chunk in the entry graph and `modulepreload`. Instead:

   - Config flags (`isFirebaseEnabled`, `hasRequiredConfig`) come from
     `@/lib/firebase-config` — pure booleans, no `firebase/*` import.
   - The handle comes from `await getDb()` in `@/lib/firestore-client`, which
     `import()`s `@/lib/firebase` on first use.

   This is safe because every hook renders seed data synchronously and only
   *subscribes* inside an effect, so nothing needs a connection to paint. Reach
   Firestore only through `const [{ …symbols }, db] = await loadFirestore()`
   (`@/lib/firestore-sdk`): it awaits `getDb()` first, and `getDb()` waits
   for the `app:painted` signal (`@/lib/app-painted`, fired by each public
   page after its first paint) plus an idle slot. Never go back to
   `Promise.all([import("firebase/firestore"), getDb()])`: the SDK import in
   that pair is not gated, so the ~200 kB chunk raced the hero again
   (2026-12-24: fixing it took mobile Lighthouse 73 → 91, LCP 5.4 → 2.7 s).
   gtag.js uses the same signal via `window.afterAppPaint` in index.html. AdSense
   (verification only; the site shows no ads) is verified by the
   `google-adsense-account` meta tag and its script loads only after the first
   scroll/tap/key, then afterAppPaint. For afterAppPaint, window `load` is too early because lazy route chunks are not
   part of it. Verify with `node scripts/measure-critical-path.mjs` (asserts
   no `firebase-vendor` `modulepreload`).

1b. **No catch-all vendor chunk; no unused providers on first paint** — in
   Rolldown a `manualChunks` group also captures its modules' dependencies, so
   the old `node_modules/ → misc-vendor` fallback dragged react-dom into a chunk
   with floating-ui, react-remove-scroll and tslib (used only by lazy dialogs),
   and `icons-vendor` shipped every admin icon. Only react, router, firebase,
   forms, utils and theming are grouped now; Radix, lucide and the rest split
   with their importers. `App.tsx` mounts no `QueryClientProvider` (nothing
   calls `useQuery`) and no `TooltipProvider` (no Tooltip is rendered); the
   Radix Toaster is lazy and mounts after `app:painted` or on the first toast.
   2026-12-27: critical path 148 → 103 kB gz; local mobile Lighthouse
   (interleaved A/B, 5 runs) 74 → 86, TBT 650 → 310 ms. Adding a provider
   back to `App.tsx` puts its whole library on every page's first paint:
   check `node scripts/measure-critical-path.mjs` before and after.

2. **Lazy-loaded sections** — Below-fold sections (Experience, Skills, Projects,
   etc.) use `React.lazy()` with per-section Error Boundaries for resilience.

3. **Firestore security** — All collections are public-read, owner-write.
   Owner is identified by email (`mounir.webdev@gmail.com`) in `firestore.rules`.
   Contact messages are public-create (form submissions), owner-read.

4. **Admin auth** — Firebase Auth (Google OAuth + Email/Password). Admin route
   is protected; access via `/admin`, signature triple-click, or footer button.

5. **Project data infrastructure** — Two-layer data model:
   - **`src/data/projects-index.ts`** — Registry mapping `C:\projects`/directories
     to canonical portfolio slugs (the single source of truth).
   - **`src/data/initial-projects.ts`** — Seed data with full project details
     (titles, descriptions, achievements, tech stack). Both layers must be kept
     in sync.
   - **`src/data/verify-project-data.ts`** — CLI fact-checker to validate that
     every portfolio entry matches a real directory on disk.
     Run with: `npx tsx src/data/verify-project-data.ts`
     (if `npx` is unavailable: `node node_modules/tsx/dist/cli.mjs src/data/verify-project-data.ts`)
   - **Claims are evidence-backed** — a `liveUrl`, achievement or metric must be
     provable from the project's own working copy under `C:\projects`, not from
     a dependency listing or an aspiration. Concretely: probe the `liveUrl`
     (the `*.web.app` host answers even when a custom domain is filtered here),
     confirm the *deployed* build actually declares that URL as its canonical /
     `og:url`, and check the claim is real in the code — a declared-but-unused
     dependency (`commander`, `firebase-admin` scheduling) or a page count read
     from a stale commit message is not a fact. `src/data/asset-references.test.ts`
     enforces the asset half of this; the claim half is enforced at review time.
   - **Publishing seed changes** — editing a seed file does NOT change live data
     until it is pushed: Admin → **Data Upload** → **Sync (update existing)**
     (console: `window.syncPortfolio()` / `window.syncCollection("projects")`).
     That rewrites docs whose title/name already exists **in place**, preserving
     Firestore ids and `createdAt`. *Seed All* only inserts missing rows;
     *Clear & Reseed* deletes and regenerates ids — recovery only.
   - **Canonical vocabularies** — `PROJECT_CATEGORIES` / `PROJECT_STATUSES` in
     `src/hooks/useProjects.ts` drive both the admin pickers and the public
     filter chips (which are derived from live data). Add a category there, not
     in the components.
   - **Binary assets** — `.gitattributes` marks PDFs/images as binary. The resume
     PDF generated by reportlab is ASCII85-only, so Git's text heuristic
     misclassified it; a CRLF conversion corrupts the xref table.
   - When adding a new project: (1) add entry to `projects-index.ts`, (2) add
     seed data to `initial-projects.ts`, (3) run verify script, (4) sync from the
     admin Data Upload tab.

6. **Index-free Firestore list queries** — All list hooks (`useProjects`,
   `useSkills`, `useExperience`, `useTestimonials`, `useLinks`, `useUpcoming`)
   read the whole collection with a bare `collection()` snapshot and
   filter/sort in the client. The
   composite indexes in `firestore.indexes.json` were declared but **never
   deployed** — server-side `where`+`orderBy` queries failed with "query
   requires an index", silently fell back to local seed data with phantom
   `local-*` ids, and admin writes against those ids no-oped or threw
   NOT_FOUND. Collections are ≤30 docs, so client-side sort is cheap and
   immune to missing-index regressions. Never reintroduce `orderBy()` in a
   list hook.

7. **Single Firestore write sanitiser** — EVERY `addDoc`/`updateDoc`/`setDoc`
   payload goes through `sanitizeDoc()` from `src/utils/firestore-write.ts`
   (deep-strips `undefined`, drops a top-level local `id`). Firestore rejects
   `undefined` values outright; optional form fields (e.g. Upcoming
   `category`) hit this on every save. `stripUndefined` is re-exported from
   `useSettings` for its unit tests. Admin tabs surface failures with
   destructive toasts instead of silent `return`s.
8. **Never precache HTML in `public/sw.js`** — Vite emits content-hashed chunk
   names and each deploy replaces the previous build, so a cached `index.html`
   points at files the next deploy deletes: the worker serves that document,
   the chunk request 404s, and the app cannot boot. Hard-refreshing does not
   help, because the worker answers before the network is consulted. Instead:
   cache-first only for `/assets/**` (safe *solely* because the name carries a
   content hash), network-first for navigations with `offline.html` as the
   fallback, and never `stale-while-revalidate` on a document. Bump
   `CACHE_VERSION` when the strategy changes so `activate` purges the old names
   — that is the only thing that repairs users who are already poisoned.
   `scripts/sw.test.ts` executes the real worker against injected globals;
   it fails 4 of 6 tests against the pre-fix version, so keep it that way.

9. **`/?sw=off` is the break-glass recovery path** — it unregisters every worker,
   deletes every cache and reloads, and runs in `main.tsx` *before* React mounts,
   because its whole purpose is the case where the app is too broken to render
   its own recovery UI. When a user reports a dead site that server-side checks
   say is healthy, this is the first thing to try. Because it must never throw,
   it checks for a callable `navigator.serviceWorker.getRegistrations` rather
   than `'serviceWorker' in navigator` — the latter is `true` for a
   defined-but-`undefined` property. See `src/utils/sw-registration.test.ts`.

10. **CV claims are guarded against seed-data drift** — `scripts/generate-cv.mjs`
    restates portfolio facts as literals instead of reading the seed data, and no
    build step regenerates the PDF.
    `scripts/generate-cv-claims.test.ts` asserts the headline numbers appear in
    both files, that the four unverifiable pre-verification metrics stay absent,
    and that the PDF is the exact file `useSettings.resumeUrl` links to.
    Regenerate with `npm run cv` (or `node scripts/generate-cv.mjs`): it renders
    HTML to a 2-page A4 PDF with the installed Chrome via puppeteer-core
    (`CHROME_PATH` to override), so the text is selectable, the links work and no
    Python is needed. Add `--html out.html` to keep the source for review. A
    claim added to the CV must already be in `src/data/`; add its number to the
    test's `claims` list. Headings carry no letter-spacing on purpose: spaced
    capitals extract as "P R O F I L E" in ATS parsers. Still manual; the test
    makes forgetting it loud instead of silent.

11. **Binary assets live in `public/` and only in `public/`** — GitHub Pages
    serves `dist/`, and `dist/` copies `public/` verbatim, so a file at the repo
    root is unreachable dead weight. It used to be worse than dead: the root
    copies of `favicon.ico`/`mounir-icon.svg` had drifted from the `public/`
    ones that are actually served, so editing one changed nothing.

    Everything raster is generated, not hand-edited, from **committed masters in
    `asset-sources/`**:

    | Command | Derives | From |
    |---|---|---|
    | `npm run assets:images` | `public/profile.webp` (512², LCP), `public/og-image.jpg` (1200×630) | `asset-sources/profile-source.png` — **currently absent on every machine**, so the script warns and skips it |
    | `npm run assets:images` | `public/technostationery-logo.webp` (192px) | `asset-sources/technostationery-logo.png` (800×200 client wordmark) |
    | `npm run assets:images` | `public/project-{domino-table,quickkeep,aquafine}.webp` (960px card art) | each project's own OG/hero PNG in `asset-sources/`, copied from that repo |
    | `npm run assets:favicons` | `favicon-{16,32,48,180,192,512}.png`, `favicon.ico` (16/32/48/256) | `public/favicon.svg` |

    Masters are committed, never gitignored, and never placed in `public/`: a
    gitignored master makes the pipeline unrunnable on the next clone (that is how
    `profile-source.png` was lost), and a master in `public/` ships to every
    visitor because `dist/` copies `public/` verbatim.

    **Do not regenerate `profile.webp`/`og-image.jpg` from the served files.** The
    avatar master is gone and the shipped 512² WebP is the only copy left; upscaling
    it to 1200×630 would visibly degrade `og-image.jpg`, so recover a real lossless
    master before running that path again. `src/data/asset-references.test.ts` pins
    the shipped dimensions against what `index.html` declares instead.

    A project with no artwork of its own keeps `image: ""` and renders the gradient +
    icon fallback in the card. Never put a stock or generated placeholder there —
    the Unsplash photos this file used to carry showed bookshelves for projects that
    had nothing to do with them.

    The favicon script rasterises with **8-bit palette PNGs** (`palette: true`,
    `quality: 90`): the source is a blurred gradient, so a plain `.png()` emits
    32-bit RGBA and the 512 px tile alone was 66 KB. It also hand-assembles a real
    ICO directory — the previous version wrote a 32×32 *PNG* to `favicon.ico`, so
    browsers saw exactly one resolution. Re-run after changing any source, and do
    not add a generated asset back at the repo root.

    `src/data/asset-references.test.ts` is the gate for all of this: every seed
    `logo`/`image`/`companyLogo`/`avatar` must resolve in `public/` **byte-exact on
    case** (readdirSync, not existsSync — Windows resolves the wrong case, GitHub
    Pages 404s), must be self-hosted, must match its file signature (a PNG named
    `.webp` is a 202 KB PNG), and no `*-source.*` master may sit in `public/`.


### Share cards (Open Graph images)

- `scripts/og/` renders a 1200×630 JPEG card per static page into `dist/og/` during the build (seoPlugin `closeBundle` → `writeOgCards(outDir, cardSpecs(posts))`): home → `og/home.jpg`, projects → `og/<slug>.jpg`, posts → `og/blog/<slug>.jpg`. Build output only; never commit them to `public/`.
- Pages name their card with `ogCardPath()` passed as `card` to `rewriteSubpageHead()`, which sets og:image/twitter:image plus width, height, type and `summary_large_image`. A card that fails to render fails the build rather than shipping a broken og:image.
- New static page: add a `CardSpec` with `path: ogCardPath("page", "<slug>")` to `cardSpecs()` and pass the same path as `card`.
- Text fits by a measured width model (`charWidth`, DejaVu Sans Bold rounded up). `og-images.test.ts` checks it against the font the machine renders with, so a CI font change shows up as a test failure, not clipped text. JPEG only: PNG measured 2–6× larger on the gradient.

### Blog

- Data: Firestore `posts` (`src/lib/blog.ts` types + Markdown subset parser, `src/hooks/usePosts.ts`). Rules: anyone reads `published == true`, owner writes with a validated slug; the public query must filter `published == true` or it is refused.
- Markdown is parsed to data and rendered as React elements (`components/blog/PostContent.tsx`) or escaped HTML (`scripts/seo/blog-pages.ts`); never `dangerouslySetInnerHTML`. Links allow only http(s), mailto, `/path`, `#`.
- The build fetches published posts over public REST (`fetchPublishedPosts`, 10 s timeout; failure = no blog pages, never a failed build; `SEO_SKIP_BLOG=1` skips it) and writes `dist/blog/<slug>/index.html` + sitemap/llms.txt entries. A post published after a deploy works via the SPA route until the next deploy.

## Code Conventions

- **Path alias:** `@/` maps to `src/`
- **No comments** unless explaining non-obvious logic (the codebase follows this)
- **Type safety:** Prefer `unknown` over `any` for error handling and external
  data. The `no-explicit-any` rule is currently a **warning** (not error) due to
  Firebase dynamic data — see ROADMAP for schema-typing plan.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `ci:`, `docs:`)
- **Line endings:** Git will normalize to LF; files use CRLF on Windows checkout
- **Tests:** Vitest + Testing Library, files sit next to the source as
  `*.test.ts(x)` (`vitest.config.ts`: jsdom, `src/test/setup.ts`). Mock
  `@/lib/firebase` and `firebase/firestore` with `vi.hoisted(...)` factories —
  see `useLinks.test.ts` (bare-collection assertions) and
  `database-uploader.test.ts` (admin sync engine) for the house style.
  `scripts/**` is included in the test glob for Node-side tooling.

## Environment Variables

Config in `.env.production` (committed — Firebase keys are public in a SPA):

```
VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID,
VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID,
VITE_FIREBASE_APP_ID, VITE_FIREBASE_MEASUREMENT_ID
```

## Known Technical Debt

See [ROADMAP.md](./ROADMAP.md) for the full issue-handling plan and priorities.
