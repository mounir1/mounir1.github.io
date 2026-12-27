# TODO — Portfolio (mounir1.github.io)

**Project:** Personal portfolio SPA — React 18 + TypeScript + Vite + Firebase (Auth/Firestore admin), deployed to GitHub Pages via Actions
**Status:** 🟢 Live and healthy; dependency security has regressed
**Last updated:** 2026-12-23 (Claude Code design polish)
**Progress:** 1/21 done

Long-form history and rationale stay in `ROADMAP.md`; this file is the actionable list that seeds into QuickKeep.

## Tasks

### Testimonial requests 2026-12-27 (branch tune/testimonials)
- [x] **Collect testimonials from clients** — unlisted `/testimonial/` page (noindex, `?project=<slug>` prefill), `testimonial_submissions` (public create-only, strict rules + emulator tests), Admin → Testimonials → Submissions (Approve / Edit & approve / Reject / Trash, pending badge, Copy request link per project), Telegram `testimonial` kind.
- [ ] **Deploy firestore.rules** (Priority: High) (Agent: owner) — until then the form gets permission-denied and shows the "email it to me" fallback.
- [ ] **Deploy the Worker** (Priority: Medium) (Agent: owner) — `cd workers/telegram-notify && npx wrangler deploy`; the deployed Worker answers 400 to the new kind (submission is still saved).
- [ ] **Send the request link to past clients** (Priority: High) (Agent: owner) — Admin → Testimonials → Copy request link.

### Parallel tuning round 2 — 2026-12-27
- [x] **Shared sub-page header** — project, blog, 404 and /projects/ pages: quick search, theme toggle, Book a call. Project pages: share row, related projects, previous/next.
- [x] **/projects/ index** — search, category filters, sorting, filters kept in the URL; static page with CollectionPage JSON-LD; breadcrumbs and "All projects" point at it.
- [x] **Share cards** — 1200×630 JPEG per page in dist/og/ at build time (home, /projects/, every project, every post).
- [x] **First load 148 → 105 kB gz** — dropped unused React Query/Tooltip providers and the catch-all vendor chunk; lazy toaster; below-fold sections start after first paint.
- [x] **Analytics counted once** — Firebase Analytics ran alongside gtag on the same ID; removed (it was also the flaky booking e2e).
- [x] **Testimonial requests** — /testimonial form, Admin → Testimonials → Submissions (approve/edit/reject), Copy request link, Telegram ping.
- [ ] **Deploy the testimonial rules and Worker** (Priority: High) (Agent: owner) — `npx firebase-tools deploy --only firestore:rules --project mounircvapp`, then `cd workers/telegram-notify && npx wrangler deploy`. Until then the form falls back to "email it to me".
- [ ] **Hero LCP: render delay is ~87% of LCP** (Priority: Medium) — make the static #seo-fallback hero match the real hero so LCP happens before React runs.
- [ ] **Remove unused `@tanstack/react-query` and `components/ui/tooltip.tsx`** (Priority: Low) — needs a working npm.
- [ ] **Re-scrape share previews** (Priority: Low) (Agent: owner) — LinkedIn Post Inspector / Facebook Sharing Debugger cache the old og:image.

### Parallel tuning round 2026-12-25 (5 sessions, merged in 60c4f138)
- [x] **SEO** — robots.txt: named crawlers were allowed into /admin (a crawler obeys only its most specific group); titles ≤ 60 / descriptions 120–160 on every page; WebSite JSON-LD; per-page hreflang (pointed at / before); blog lastmod; llms.txt About section.
- [x] **Accessibility** — contact form validates in place (error summary, focus to first invalid field, announced status), named time slots, AA contrast in the light theme (primary 40% → 33% lightness), site-wide focus outline, heading order; `scripts/a11y-audit.mjs` (0 findings, both themes).
- [x] **Quick search (Ctrl/⌘+K)** — sections, projects, posts, CV, email, LinkedIn/GitHub, theme; lazy chunk ~4 kB gz, ~1 kB gz on first load; button on phones, tablets and desktop.
- [x] **Admin → Overview → Content health** — stale roadmap targets, missing visuals, internal text (local paths, TODO.md, localhost…), duplicate slugs, bad links, blog/settings checks; each issue opens the item.
- [x] **Reliability** — 103 new tests; fixed: hero counters ignored live settings, experience dates a month early west of UTC, a null settings field crashed the whole site, malformed docs crashed sections, unknown booking time zones threw.
- [ ] **Review Content health warnings** (Priority: Medium) (Agent: owner) — expect the four past roadmap targets and projects with no image or logo.
- [x] **Quick search on project and blog pages** — done 2026-12-27: shared `SubpageHeader` (home, back link, Ctrl/⌘+K search, theme, Book a call) on project, blog and 404 pages; project pages also got related projects, previous/next and a share row (copy link, LinkedIn).
- [ ] **Real per-project `updatedAt` in the seed** (Priority: Low) — sitemap lastmod is the build date for every project.

### Blog, flags, motion 2026-12-24
- [x] **Blog** — the Settings switch had no blog behind it. Now: `posts` collection (public reads published only; rules deployed + emulator tests), Admin → Blog editor (Markdown subset, preview, publish/draft, Trash), home "Writing" section once a post is published, `/blog/:slug` page (reading progress, BlogPosting JSON-LD, read next), static `dist/blog/<slug>/` pages + sitemap/llms.txt entries generated at build from published posts.
- [x] **Nav highlight, roadmap dates, mobile filters** — nav highlight was frozen on Home (observer bound to replaced placeholders); passed roadmap targets now hidden publicly and flagged in admin (was "Invalid Date"); category pills are one swipeable row on phones with counts; progress line + back-to-top.
- [ ] **Set new roadmap targets** (Priority: Medium) (Agent: owner) — all four Upcoming items had targets in 2025-Q3..2026-Q2; Admin → Upcoming marks them "passed — update it" (format 2027-Q2, 2027-06 or 2027-06-30).
- [ ] **Write the first post** (Priority: Medium) (Agent: owner) — the section stays hidden until one is published; redeploy afterwards so its static page and sitemap entry exist.
- [x] **Feature flags** — Availability badge and Maintenance banner now work; Services/Education/Certifications marked "Not built yet" and disabled.
- [x] **Motion** — pointer spotlight on project/blog cards, count-up hero stats, View Transitions between pages; all CSS/rAF only, off with reduced motion. Live mobile Lighthouse after: home 93, project 96.
- [x] **BITA store audit** — SEO/ads/speed plan written as the doc "BITA store: SEO, ads and speed plan" (claude.ai artifact D43VBztNyrzWBFvcxz24Q2). Changes there are done in Odoo/Cloudflare by the owner.

### Appointments, notifications, links 2026-12-23
- [x] **Book a call** — contact form type "Book a Call": Sun–Thu, 09:00–17:30 Algiers, 30-min slots shown in the visitor's zone, 15–60 min, video/phone; hero link "Or book a 30-minute call"; shareable `/#book`. Logic in `src/lib/appointments.ts` (tested).
- [x] **Admin → Inbox & Calls** — upcoming-calls strip, All/Calls/Messages views, confirm / propose new time / decline with prefilled emails, meeting link, Google Calendar + .ics invite, error toasts, live-updating detail pane, URL-encoded mailto (the old Reply link broke on & and #).
- [x] **Public page no longer subscribes to the owner-only inbox** — `submitContactMessage` is standalone; the old hook opened a snapshot listener that the rules always refused.
- [x] **Telegram notifier** — `workers/telegram-notify` (Cloudflare Worker, tested): pings the owner on every message/call request; bot commands /start /id /status /help. Spam guard: origin allowlist, size cap, validation, 5/min/IP, form honeypot.
- [x] **Animation fixes** — hero "ring" rotated the whole square (the tilted slab behind the photo); now a clipped 2px rotating border. Floating cards use reduced-motion-aware classes. Section headers, experience entries and project cards fade in once on scroll (`ui/reveal.tsx`).
- [x] **Project details dialog** — every card opens the long description, highlights, challenges/solutions, role/duration/team, full stack and all links.
- [x] **Link audit** — 40 live + 25 seed URLs checked: ogent.hotech.systems now redirects to ogent.hotech.app (seed updated); pim.technostationery.com still 526 in live data (fixed in seed, needs Sync).
- [x] **Set up the Telegram bot** — done 2026-12-24: @mabportfoliobot, Worker `portfolio-telegram-notify.mounir-webdev.workers.dev` (secrets set, webhook registered), `VITE_NOTIFY_URL` in `.env.production`, Admin → Settings shows status + test button. Token rotated and groups disabled the same day.
- [ ] **Deploy firestore.rules** (Priority: High) (Agent: owner) — `npx firebase deploy --only firestore:rules` so call requests keep their structured slot (until then they are saved as type "other" with the slot in the text).
- [ ] **Sync seed → Firestore** (Priority: High) (Agent: owner) — Admin → Data Upload → Sync: applies the Ogent URL, PIM fix and IT Collaborator logo to the live site.

### Admin plan 2026-12-23 — fixes, tunings, events & actions
Audit basis: `pages/Admin.tsx`, all `components/admin/**`, `firestore.rules`. Order = dependency order; each phase ships on its own.

#### Phase 0 — security (do first)
- [x] **Owner rule must require a verified email** (Priority: Urgent) (Agent: claude) — `isOwner()` matches `token.email == "mounir.webdev@gmail.com"` with no `email_verified` check, and the admin login offers email/password. If an unverified email/password account with that address can be created, it gets full write access. Add `request.auth.token.email_verified == true`, replace the `REPLACE_WITH_YOUR_FIREBASE_UID` placeholder with the real UID, then deploy rules. Owner: in Firebase Console → Authentication, disable Email/Password sign-up if only Google is used. — Done 2026-12-23 locally: rule now requires `email_verified`, UID placeholder removed, `scripts/firestore-rules.test.ts` guards it. **Owner: deploy rules** (`npx firebase deploy --only firestore:rules`).
- [x] **Owner gate in the UI** (Priority: High) (Agent: claude) — any signed-in Google account currently gets the full admin shell (writes then fail one by one). Show "Not authorised" + sign-out for non-owners; share the owner identity between the UI and rules from one constant. — Done 2026-12-23: `src/lib/owner.ts` shared constant; non-owners see "Not authorised".

#### Phase 1 — fixes
- [x] **Tab in the URL** (Priority: High) (Agent: claude) — `/admin#messages` etc.; refresh, back button and the Telegram "Open inbox" button land on the right tab (it is in-memory state today, always resets to Overview). — Done 2026-12-23.
- [x] **One confirm dialog, soft delete** (Priority: High) (Agent: claude) — six tabs use `window.confirm` + hard delete. Replace with a shared ConfirmDialog and a `deletedAt` soft delete + "Trash" with restore (30 days); messages keep permanent delete. — Done 2026-12-23: `confirmAction` + `admin_trash` with Undo toast and a Trash panel under Data & Trash (needs rules deploy).
- [x] **Guard Clear & Reseed** (Priority: High) (Agent: claude) — DataManager wipes collections after a plain `confirm()`. Require typing the collection name and download an automatic JSON backup first. — Done 2026-12-23: typed confirmation + automatic JSON backup download.
- [x] **Unsaved-changes guard** (Priority: Medium) (Agent: claude) — warn on tab switch / page leave when a form is dirty. — Done 2026-12-23: `GuardedDialogContent` on all edit dialogs + Settings draft; tab switch and page close ask first.
- [x] **Readable auth errors** (Priority: Low) (Agent: claude) — map `auth/invalid-credential` etc. to plain text; the login error box uses light-theme colours (`bg-red-50`) on the dark UI. — Done 2026-12-23.
- [x] **Recognise legacy call requests** (Priority: Medium) (Agent: claude) — requests saved before the appointment rules are deployed are type "other" with a `[Call request]` prefix; show them under Calls and offer "convert to appointment". — Done 2026-12-23 (shown under Calls with a badge; "convert" still open). Convert: not needed — inbox had 0 legacy requests on 2026-12-24 and the rules now accept proper appointments.

#### Phase 2 — tunings
- [x] **Projects: order & bulk** (Priority: High) (Agent: claude) — drag-to-reorder (writes `priority`), multi-select feature/hide/delete, duplicate, and a warning when more than 6 are featured (the public grid shows 6). — Partly done 2026-12-23: up/down reorder, duplicate (hidden copy), "Homepage" vs "Featured · not shown" badge. Bulk select still open. Bulk select done 2026-12-24 (feature/unfeature/hide/show/trash, tested).
- [ ] **Live card preview** (Priority: Medium) (Agent: claude) — the project/experience forms render the public card beside the form.
- [ ] **Overview as a to-do list** — partly done 2026-12-23 ("Needs attention": calls, unread, >6 featured, PIM link; drift check still open) (Priority: Medium) (Agent: claude) — pending calls, unread messages, broken links, featured count, and "N docs differ from seed → Sync" drift check.
- [ ] **Link health check** (Priority: Medium) (Agent: claude) — button (and weekly cron, Phase 3) that checks every liveUrl/githubUrl/link through the Worker; flags 4xx/5xx/redirects (would have caught the PIM 526 and the Ogent move).
- [ ] **Settings → Availability** (Priority: Medium) (Agent: claude) — booking days, hours, time zone, slot length, blocked dates; the form reads them instead of constants in `lib/appointments.ts`.
- [ ] **Inbox: notes, templates, follow-ups** (Priority: Medium) (Agent: claude) — private notes per message, editable reply templates (Settings), "remind me" date.
- [x] **Hide booked slots** (Priority: Medium) (Agent: claude) — on confirm, write the slot to a public minimal `busy_slots` collection (start + duration only); the booking form hides them. The inbox itself stays owner-only. — Done 2026-12-23: `busy_slots` (start + length only), written on confirm/propose, removed on decline/done; rules deployed.
- [x] **Per-project pages & conversion events** (Priority: Low) (Agent: claude) — `/projects/<slug>` with OG tags (the details dialog is the template); GA events for book-a-call opened/submitted and CV downloads, shown on Overview. — Events done 2026-12-23 (`src/lib/track.ts`: cv_download, book_call_open, book_call_request, generate_lead, project_details, project_link). Per-project pages still open. Pages done 2026-12-24: `/projects/<slug>/`, 26 static pages with own head + JSON-LD, in sitemap.
- [ ] **Command palette** (Priority: Low) (Agent: claude) — Ctrl+K search across projects, experience, skills, messages; jump to edit.

#### Phase 3 — events & actions
- [ ] **Event log** (Priority: High) (Agent: claude) — `admin_events` collection (owner write/read): `{ type, entity, entityId, summary, before?, after?, at }` written by every admin action (created / updated / deleted / featured / synced / call confirmed…). Activity feed on Overview with filters; "restore this version" from `before`. Visitor events (message.created, appointment.requested) are read from `contact_messages`, not written by visitors. — Started 2026-12-23: `src/lib/admin-events.ts`, written on delete/restore/purge/sync/reseed/call actions, feed on Overview. 2026-12-24: create/update events from every tab (projects, experience, skills, testimonials, links, settings) and All/Content/Bookings/Data filters on the feed. Open: restore-from-before (needs `before` snapshots).
- [ ] **Telegram two-way actions** (Priority: High) (Agent: claude) — inline Confirm / Propose / Decline buttons on call notifications and Archive / Spam on messages; the Worker updates Firestore via a service account (REST + signed JWT) and writes an event. Commands: /today, /calls, /inbox. Depends on: bot set up, Phase 0.
- [ ] **Automations (trigger → action)** (Priority: Medium) (Agent: claude) — Worker Cron Triggers, toggled in Settings → Automations:
  - appointment.confirmed → Telegram reminder 24 h and 1 h before; .ics to the visitor — 2026-12-24: 1 h reminder + 08:00 Algiers digest of the day's calls live (Worker crons, reads the public `busy_slots` mirror, no credentials). Open: .ics to the visitor (needs email sending).
  - message unanswered > 24 h → Telegram nudge (needs the service account: contact_messages is owner-only); daily digest of calls done (08:00)
  - spam signals (honeypot, repeat sender, link-stuffed text) → auto-mark spam
  - weekly link check → Telegram alert on failures — 2026-12-24: `scripts/check-links.mjs` + `.github/workflows/link-check.yml` (Mondays; a failed run emails the owner). Open: Telegram alert once the bot exists.
  - content changed → reminder to Sync / regenerate the CV
- [ ] **Visitor auto-acknowledgement** (Priority: Medium) (Agent: triage) — email the visitor on submit (Resend/Brevo free tier, from the Worker); pick provider + sender domain first.

#### Phase 4 — quality
- [x] **Rules tests** (Priority: High) (Agent: claude) — emulator tests for `isOwner` (verified vs unverified), appointment validation and `admin_events`. — Done 2026-12-23: `npm run test:rules` (emulator, 10 tests), in CI since 2026-12-24 (the 12-23 workflow edit had silently not applied).
- [ ] **Playwright E2E for admin** (Priority: Medium) (Agent: claude) — 2026-12-24: public smoke suite exists (`e2e/`, puppeteer-core, runs in CI after Build); admin flows still need an emulator-backed signed-in session. Planned: login (emulator), CRUD, sync, inbox actions, confirm-call flow.
- [ ] **Error reporting** (Priority: Low) (Agent: triage) — admin failures to `admin_events` (type `error`) as a free first step.

### Design polish 2026-12-23
- [x] **Unified section headers** — shared `ui/section-header.tsx` (eyebrow + title + gradient accent) on Experience, Skills, Projects, Roadmap, Testimonials, Contact; fixes the gradient text cropping the descenders of "Upcoming Projects".
- [x] **Hero** — aligned to the 6xl grid shared with the nav and sections, compact availability badge (note hidden on mobile, contrast fixed in dark), emoji badges replaced with icons, floating emoji tech chips and hover-scale gimmicks removed.
- [x] **Experience** — company logos instead of emojis, cleaner cards, removed the duplicate stats strip, decorative signatures and filler copy.
- [x] **Projects** — at most 6 large cards (the rest go to "More Projects"); dropped the "Featured" badge every card had; status badge only for in-development/in-progress/maintenance/archived; buttons pinned to the card bottom; descriptions clamped to 4 lines; search icon was painted under the input.
- [x] **Footer** — plain link columns instead of pill buttons, one copyright row; removed the duplicate `id="contact"` (it is only set when the contact form is off).
- [ ] **Replace the hero photo** (Priority: High) (Agent: owner) — the current `profile.webp` is a webcam frame with a raised hand; a head-and-shoulders shot on a plain background would lift the whole page. Keep a lossless master in `asset-sources/profile-source.png` and run `npm run assets:images`.
- [x] **Trim featured flags in Firestore** — done 2026-12-23: seed features the top 6, live data synced via `sync-firestore-rest.ts --apply`. (Priority: Medium) (Agent: owner) — most live projects are `featured: true`; the UI now caps at 6 but the admin order decides which 6. Also sync the seed so IT Collaborator uses its own logo instead of the Techno Stationery one.
- [x] **Performance: third parties and Firebase after first paint** — 2026-12-24: `app:painted` signal gates gtag, AdSense and Firestore (`loadFirestore()`); home eager. Lighthouse mobile median: 73 → 92, LCP 5.4 → 2.7 s.
- [x] **SEO generated from seed data** — 2026-12-23: `scripts/seo/seo-content.ts` + Vite plugin build the crawler fallback (experience, projects, skills), a ProfilePage/Person/ItemList JSON-LD graph, `llms.txt` and `sitemap.xml` from `src/data`; title/description/OG refreshed (`og:type=profile`). Checked: no-JS view has 1 h1 + 4 h2, CLS 0 after hydration.
- [ ] **Hero bio copy** (Priority: Low) (Agent: owner) — "Transforming complex business challenges into elegant digital solutions…" is generic; a concrete line (hotel ERP, Magento, integrations) reads stronger. Edit in Admin → Settings.

### Review 2026-12-08
- [x] **Health gate re-run** — 2026-12-08 on `main` @ `391fa6bf` (clean tree): `type-check` clean, `lint` 0 errors / 20 warnings, `vitest` **191/191** (22 files), live site HTTP 200.

### Audit 2026-12-08 (Lighthouse on live site + link/data fact-check)
- [x] **Progress bars exposed no value** — shared `ui/progress.tsx` never passed `value` to the Radix root, so every skill bar was `indeterminate` with no `aria-valuenow`; fixed, skill bars labelled, regression test added.
- [x] **Icon-only GitHub link had no accessible name** — `aria-label` added on project cards.
- [x] **Low-contrast years badge** — removed `opacity-60` (2.99:1 → muted-foreground contrast).
- [x] **Google Analytics off the critical path** — gtag.js (180 KB) now loads after `window.load`; the inline dataLayer stub still records the pageview.
- [x] **Fact-check project data** — verifier: 23/26 local pass, 0 missing; all 36 URLs checked, only PIM fails (below). it-collaborator and mab-erp still have no evidence recorded.
- [x] **pim.technostationery.com returns Cloudflare 526** — 2026-12-09: PIM moved to Akeneo SaaS. Code data updated: liveUrl removed, copy says self-hosted then moved to SaaS (the SaaS URL is a sandbox login page, so it is not linked).
- [ ] **Apply the PIM update to live Firestore** (Priority: High) (Agent: owner) — the live site renders Firestore, not the code copy. In Admin: Projects → "Akeneo PIM — Production Deployment & Hardening": clear Live URL, replace the "Live production PIM at pim.technostationery.com" achievement; Experience → Techno Stationery: replace the "administer Akeneo PIM 6 … at pim.technostationery.com" achievement; Skills → Akeneo: update the description. Text to paste is in src/data (initial-projects/experience/skills).
- [ ] **Re-run Lighthouse from a clean network** (Priority: Low) (Agent: owner) — local Kaspersky web protection injects a script and ~7 s TTFB, so local perf scores (mobile 73 / desktop 66) are not representative; use PageSpeed Insights.
- [ ] **Unused logos in public/** (Priority: Low) (Agent: free) — cegid, odoo, jira, openproject, mounirtms, dashboard-technostationery, professional-avatar are unreferenced in code; confirm Firestore project docs do not use them, then delete. 2026-12-14: `apple-touch-icon-temp.svg`, `src/assets/logo.svg` and `src/assets/site.webmanifest` were dead and are gone; the root copies of robots/sitemap/manifest/profile.webp (Vite only serves `public/`) are removed too.

### Security & dependencies
- [ ] **Rotate the Brandfetch API key** (Priority: Urgent) (Agent: owner) — it was hard-coded in `src/lib/services/brandfetch.ts`, shipped in the public Admin chunk and is in git history since c92414d6. 2026-12-09: removed from code (admin now asks for the key and keeps it in that browser only). Revoke the old key in the Brandfetch dashboard and paste the new one in the admin brand picker.
- [x] **Typed the admin settings and Brandfetch payloads** — 2026-12-09: 13 `no-explicit-any` warnings removed (lint 20 → 7, the rest are fast-refresh hints in shadcn files).
- [x] **Fix the 10 production npm vulnerabilities** — 2026-12-08, branch `fix/npm-audit-2026-12`: `npm audit fix` (criticals cross-spawn/websocket-driver gone), removed unused `zod` + `@hookform/resolvers` (no imports anywhere), `overrides` `@grpc/grpc-js` ^1.13.6 (advisories were server-side only). Prod audit **0**. Gate: type-check, lint 0 errors, 191/191, build, critical-path budget all pass.
- [x] **Upgrade Firebase past 12.1 without breaking the first-paint budget** — 2026-12-08: root cause was `build.target: "es2020"` downleveling class fields into `@oxc-project/runtime` helpers that rolldown shared through `firebase-vendor`, so the entry (ErrorBoundary) imported a 0.3 KB helper from a 700 KB chunk. Target raised to `es2022` (native class fields); Firebase `^12.19.0`; first paint 144 KB / 124 KB gzip, budget PASS.
- [x] **Triage the stale dependabot branches** (Priority: Medium) (Agent: free) — 14 `dependabot/*` branches on origin (vite, vitest 4 and 5, eslint, undici, nanoid, postcss-selector-parser…). Close any that the audit fix supersedes; merge patch/minor ones whose CI is green. Claude reviews before merge. 2026-12-14: every in-range bump (Radix, react-query, eslint, vitest 4.1.12, testing-library, sharp…) applied on main plus the zod advisory fix; dependabot closes the superseded PRs. Majors (React 19, vitest 5, firebase 13, lucide 1, tailwind-merge 3) stay open as deliberate upgrades.
- [x] **Delete leftover remote branches** (Priority: Low) (Agent: free) — `chore/quickkeep-github-url`, `feat/publish-portfolio-data-and-branding`, plus the `github-token` remote's `genspark_ai_developer` and `senior-developer-portfolio-optimization-*`. Confirm each is merged or abandoned first. 2026-12-14: deleted `chore/quickkeep-github-url` (would link a private repo), `fix/npm-audit-2026-12` (merged); `feat/publish-…` and the github-token branches were already gone. `master` re-synced to `main` as the documented backup.
- [x] **Remove the `github-token` git remote** (Priority: Low) (Agent: free) — it duplicates `origin`; its token was stripped in July, so the remote has no purpose. 2026-12-14: removed.
- [ ] **Confirm the two PATs from the July incident are revoked** (Priority: High) (Agent: owner) — ROADMAP P0 says they were stripped locally; revocation at github.com/settings/tokens was never confirmed.
- [ ] **Re-authenticate `gh` for mounir1** (Priority: High) (Agent: owner) — all three `gh` accounts (mounir1, mounirtms, mabderrahmani-hotech) report invalid tokens, so no agent can open or merge PRs. Run `gh auth login -h github.com`.
- [ ] **Branch protection on `main`** (Priority: Medium) (Agent: owner) — require CI to pass before merge; needs repo admin in the GitHub UI.

### Project data (Mab coverage)
- [ ] **Decide which Mab projects are public** (Priority: High) (Agent: owner) — MabCoin is still listed publicly although the workspace classifies it as confidential; also decide on AIBlogger, the internal dashboard, the Moodle clone, Dateinfo, domino-table and licence-tool.
- [ ] **Add the approved Mab entries** (Priority: Medium) (Agent: claude) — registry + seed entries with evidence-backed summaries, working URLs and self-hosted artwork; keep the verifier green.
- [ ] **Record repo URLs for the remote-only entries** (Priority: Low) (Agent: owner) — `it-collaborator` and `mab-erp` are the two remaining verifier warnings.
- [ ] **Sync the seed through the admin and verify the live cards** (Priority: Medium) (Agent: owner) — Admin → Data Upload → Sync, then check every card and link on the live site.

### Quality (ROADMAP open items)
- [x] **Type the Firestore data layer** (Priority: Medium) (Agent: free) — clears most of the 20 `no-explicit-any` / lint warnings; tests must stay 191/191. 2026-12-14: lint is at 0 warnings (no `any` left); shadcn variant exports exempted from the fast-refresh rule.
- [ ] **Run CI on dependabot PRs** (Priority: Medium) (Agent: claude) — so patch bumps can merge on green without manual testing.
- [ ] **Shrink the `firebase-vendor` chunk** (Priority: Low) (Agent: claude) — about 391 KB; already off the first paint, so lazy-load further only if the measured gain is worth it.
- [ ] **Service worker cache strategy review** (Priority: Low) (Agent: claude) — HTML is no longer cached (#57); decide versioned asset caching and offline fallback.
- [ ] **Error tracking** (Priority: Low) (Agent: triage) — pick a free tier (Sentry or similar) or a minimal Firestore error log.
- [ ] **Playwright E2E for admin CRUD** (Priority: Medium) (Agent: claude) — login, create/edit/delete project, sync.
- [x] **Dark mode toggle** — already shipped (navigation `ThemeToggle`, `next-themes`, dark default); the "unused" note in ROADMAP was stale. 2026-12-08 opencode attempt rejected: it switched the default to system and broke the icon states. A system option stays an owner design call.
- [ ] **Internationalization** (Priority: Low) (Agent: triage) — English only today; French/Arabic would fit the audience. Product call first.
- [ ] **Visual regression tests** (Priority: Low) (Agent: triage) — Chromatic/Percy; only worth it once E2E exists.
