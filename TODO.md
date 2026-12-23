# TODO — Portfolio (mounir1.github.io)

**Project:** Personal portfolio SPA — React 18 + TypeScript + Vite + Firebase (Auth/Firestore admin), deployed to GitHub Pages via Actions
**Status:** 🟢 Live and healthy; dependency security has regressed
**Last updated:** 2026-12-23 (Claude Code design polish)
**Progress:** 1/21 done

Long-form history and rationale stay in `ROADMAP.md`; this file is the actionable list that seeds into QuickKeep.

## Tasks

### Appointments, notifications, links 2026-12-23
- [x] **Book a call** — contact form type "Book a Call": Sun–Thu, 09:00–17:30 Algiers, 30-min slots shown in the visitor's zone, 15–60 min, video/phone; hero link "Or book a 30-minute call"; shareable `/#book`. Logic in `src/lib/appointments.ts` (tested).
- [x] **Admin → Inbox & Calls** — upcoming-calls strip, All/Calls/Messages views, confirm / propose new time / decline with prefilled emails, meeting link, Google Calendar + .ics invite, error toasts, live-updating detail pane, URL-encoded mailto (the old Reply link broke on & and #).
- [x] **Public page no longer subscribes to the owner-only inbox** — `submitContactMessage` is standalone; the old hook opened a snapshot listener that the rules always refused.
- [x] **Telegram notifier** — `workers/telegram-notify` (Cloudflare Worker, tested): pings the owner on every message/call request; bot commands /start /id /status /help. Spam guard: origin allowlist, size cap, validation, 5/min/IP, form honeypot.
- [x] **Animation fixes** — hero "ring" rotated the whole square (the tilted slab behind the photo); now a clipped 2px rotating border. Floating cards use reduced-motion-aware classes. Section headers, experience entries and project cards fade in once on scroll (`ui/reveal.tsx`).
- [x] **Project details dialog** — every card opens the long description, highlights, challenges/solutions, role/duration/team, full stack and all links.
- [x] **Link audit** — 40 live + 25 seed URLs checked: ogent.hotech.systems now redirects to ogent.hotech.app (seed updated); pim.technostationery.com still 526 in live data (fixed in seed, needs Sync).
- [ ] **Set up the Telegram bot** (Priority: High) (Agent: owner) — follow `workers/telegram-notify/README.md` (BotFather token, `wrangler deploy`, webhook, chat id, `VITE_NOTIFY_URL`).
- [ ] **Deploy firestore.rules** (Priority: High) (Agent: owner) — `npx firebase deploy --only firestore:rules` so call requests keep their structured slot (until then they are saved as type "other" with the slot in the text).
- [ ] **Sync seed → Firestore** (Priority: High) (Agent: owner) — Admin → Data Upload → Sync: applies the Ogent URL, PIM fix and IT Collaborator logo to the live site.

### Plan — next tunings
- [ ] **Availability in Settings** (Priority: Medium) (Agent: claude) — move booking days/hours/time zone from constants into Admin → Settings; add blocked dates (holidays, travel).
- [ ] **Hide booked slots** (Priority: Medium) (Agent: claude) — needs a public, minimal `busy_slots` collection written by the owner on confirm (the inbox itself must stay owner-only).
- [ ] **Telegram actions** (Priority: Medium) (Agent: claude) — inline Confirm/Decline buttons in the notification; requires the Worker to write Firestore through a service account (REST + OAuth JWT). Also a daily digest of unanswered inquiries.
- [ ] **Email confirmation to the visitor** (Priority: Medium) (Agent: triage) — automatic acknowledgement via a transactional provider (Resend / Brevo free tier) from the same Worker.
- [ ] **Per-project pages** (Priority: Low) (Agent: claude) — `/projects/<slug>` routes with OG tags so a single project can be shared; the dialog content is the starting point.
- [ ] **Admin quality** (Priority: Medium) (Agent: claude) — drag-to-reorder project priority, bulk feature/unfeature, preview a card before saving, Playwright E2E for login → CRUD → sync.
- [ ] **Analytics on conversions** (Priority: Low) (Agent: claude) — GA events for "book a call" opened/submitted and CV downloads.

### Design polish 2026-12-23
- [x] **Unified section headers** — shared `ui/section-header.tsx` (eyebrow + title + gradient accent) on Experience, Skills, Projects, Roadmap, Testimonials, Contact; fixes the gradient text cropping the descenders of "Upcoming Projects".
- [x] **Hero** — aligned to the 6xl grid shared with the nav and sections, compact availability badge (note hidden on mobile, contrast fixed in dark), emoji badges replaced with icons, floating emoji tech chips and hover-scale gimmicks removed.
- [x] **Experience** — company logos instead of emojis, cleaner cards, removed the duplicate stats strip, decorative signatures and filler copy.
- [x] **Projects** — at most 6 large cards (the rest go to "More Projects"); dropped the "Featured" badge every card had; status badge only for in-development/in-progress/maintenance/archived; buttons pinned to the card bottom; descriptions clamped to 4 lines; search icon was painted under the input.
- [x] **Footer** — plain link columns instead of pill buttons, one copyright row; removed the duplicate `id="contact"` (it is only set when the contact form is off).
- [ ] **Replace the hero photo** (Priority: High) (Agent: owner) — the current `profile.webp` is a webcam frame with a raised hand; a head-and-shoulders shot on a plain background would lift the whole page. Keep a lossless master in `asset-sources/profile-source.png` and run `npm run assets:images`.
- [ ] **Trim featured flags in Firestore** (Priority: Medium) (Agent: owner) — most live projects are `featured: true`; the UI now caps at 6 but the admin order decides which 6. Also sync the seed so IT Collaborator uses its own logo instead of the Techno Stationery one.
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
