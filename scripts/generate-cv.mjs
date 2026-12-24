#!/usr/bin/env node
/**
 * Builds public/Mounir_Abderrahmani_Resume.pdf, the file the site's download
 * button serves (useSettings.resumeUrl).
 *
 * Every claim below restates src/data/initial-experience.ts,
 * initial-projects.ts and initial-skills.ts (the fact-checked seed data);
 * scripts/generate-cv-claims.test.ts pins the headline numbers to both files
 * and keeps the debunked pre-verification metrics out. Change a fact there
 * first, then here.
 *
 * Renders HTML with the locally installed Chrome (puppeteer-core, already a
 * dev dependency for the e2e smoke tests), so the PDF has real text, working
 * links and print typography. No Python needed.
 *
 *   npm run cv                      # writes the PDF
 *   CHROME_PATH=/path/to/chrome npm run cv
 *   npm run cv -- --html out.html   # also writes the HTML, for review
 */
import { writeFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const OUT = resolve('public', 'Mounir_Abderrahmani_Resume.pdf');
const SITE = 'https://mounir1.github.io/';
const site = (campaign) => `${SITE}?utm_source=resume&utm_medium=pdf&utm_campaign=${campaign}`;

// ── Content ────────────────────────────────────────────────────────────────

const person = {
  name: 'Mounir Abderrahmani',
  title: 'Senior Full-Stack Developer',
  focus: 'Hospitality ERP · E-commerce · AI agents (MCP) · Edge & offline-first apps',
  location: 'Algeria · Remote',
  email: 'mounir.webdev@gmail.com',
  phone: '+213 674 09 48 55',
  links: [
    { label: 'mounir1.github.io', href: site('header') },
    { label: 'github.com/mounir1', href: 'https://github.com/mounir1' },
    { label: 'linkedin.com/in/mounir1badi', href: 'https://linkedin.com/in/mounir1badi' },
  ],
};

const summary =
  'Full-stack developer with 10+ years of production work, most of it on systems people rely on every day. ' +
  "Since 2017 I have built and evolved WebEX (OWeb Cloud), HoTech's multi-tenant hotel ERP in Ext JS 8, and I now build " +
  'the React/TypeScript front-end of its next property management system. I run Techno Stationery\u2019s e-commerce stack ' +
  'end to end \u2014 a live Magento 2.4 store powered by 28 open-source extensions I wrote \u2014 and I ship my own products: ' +
  'an edge-native platform on Cloudflare Workers with an MCP server, and installable offline-first web apps on Firebase. ' +
  'I care about typed integration layers, automated tests, and owning a system from the first commit to production.';

const highlights = [
  { value: '2017', label: 'building WebEX, a multi-tenant hotel ERP in daily use' },
  { value: '28', label: 'open-source Magento 2.4 extensions, 20 live in production' },
  { value: '~6,478', label: 'Siesta tests kept green on the WebEX release pipeline' },
  { value: '167', label: 'typed AI tools in Ogent, the hotel ERP\u2019s MCP agent' },
];

const experience = [
  {
    role: 'Front-End Developer \u2014 Nava PMS',
    org: 'HoTech',
    meta: 'Contract · Remote',
    dates: '2025 \u2013 Present',
    points: [
      'Built the <b>Room Rack</b> reservation timeline on Syncfusion Scheduler, the operational centre of the property-management system.',
      'Designed one typed integration seam over the <b>OREST</b> hospitality API: authentication, token refresh and a query builder.',
      'Mock-first development with <b>MSW</b>, so the UI runs and is tested without a live backend; 90%+ logic-layer coverage enforced in Vitest.',
      'Feature-sliced React + TypeScript architecture, <b>Playwright</b> end-to-end tests and a Dockerised multi-stage build.',
    ],
  },
  {
    role: 'Hotel ERP Developer \u2014 WebEX (OWeb Cloud)',
    org: 'HoTech',
    meta: 'Remote',
    dates: 'Aug 2017 \u2013 Present',
    points: [
      'Deliver the modules that run daily hotel operations in a multi-tenant <b>Ext JS 8</b> SPA: front office, reservations, rooms, POS, sales, stock, accounting, HR, CRM and statistics.',
      'Maintain the modular Sencha architecture \u2014 <b>14+</b> dynamically loaded feature packages over 3 shared core packages \u2014 and two production brand themes (Otello, Amonra) with automated SVG font subsetting.',
      'Own the OREST API integration layer (auth, request handling, error envelopes) reused by every module; embedded the Bryntum Scheduler, the WebCMS page builder (8 CMS types) and the Ogent AI assistant in the ERP shell.',
      'Keep <b>~6,478 Siesta tests</b> green and the release pipeline healthy: Sencha Cmd + npm \u2192 Docker \u2192 Jenkins \u2192 Kubernetes, with Workbox and Brotli for performance.',
      'Across the wider HoTech platform: Next.js hotel services (booking engine, e-payment, e-concierge), a Go (Fiber) server-rendered website engine, a Vue 3 + Go CMS, a GrapesJS site builder, and a Playwright suite that tests WebEX, Builder and Website together.',
    ],
  },
  {
    role: 'Lead E-commerce & Platform Developer',
    org: 'Techno Stationery',
    meta: 'Full-time · Algeria',
    dates: 'Jan 2022 \u2013 Present',
    points: [
      'Run <b>technostationery.com</b>, a live Magento 2.4 store, end to end: Elasticsearch search, Redis and full-page cache behind Cloudflare, Linux/Nginx hosting, security patching and deployments.',
      'Authored and open-sourced the <b>MAB Modules</b> suite \u2014 28 Magento 2.4 extensions: Yalidine shipping across 165+ pickup centres in all 58 wilayas, multi-source inventory with distance-based warehouse selection, Algerian address validation, Firebase social login and WebPush cart recovery.',
      'Deployed and ran <b>Akeneo PIM 6</b> (PHP 8.3, MariaDB, Elasticsearch, Redis, Varnish), including a documented malware clean-up and stabilisation, then moved product data to Akeneo\u2019s SaaS edition.',
      'Built the operations dashboard (<b>dashboard.technostationery.com</b>): tasks, server health, Telegram alerts and AI-assisted reports on Cloudflare Workers AI.',
      'Wrote 53 Node.js jobs on the Magento REST API (catalogue updates, 2021\u20132024 order extracts, per-dealer delivery reports) and Techno-ETL, which syncs MDM inventory and prices into Magento.',
    ],
  },
  {
    role: 'Founder & Architect \u2014 MabCoin / Mab Arena',
    org: 'Personal venture',
    meta: 'Remote',
    dates: 'Jul 2025 \u2013 Present',
    points: [
      'Edge-native, multi-tenant reasoning-rating platform on <b>Cloudflare Workers</b> with Hono, D1 (SQLite) and KV.',
      'Remote <b>MCP server exposing 12 tools</b> to any MCP client, and an AI gateway with per-tenant rolling 24-hour budgets.',
      'Telegram developer console (@Mymabcoinbot) and an AI-generated programming-challenge engine linked to reasoning sessions.',
      'CI quality gate green at <b>89/89</b> automated checks across five smoke-test suites plus boundary lint gates.',
    ],
  },
  {
    role: 'Freelance Full-Stack Developer',
    org: 'Independent',
    meta: 'Algeria / Remote',
    dates: '2016 \u2013 2021',
    points: [
      'Delivered websites and web applications for local businesses and organisations in JavaScript, PHP and MySQL.',
      'Grew from front-end builds into complete design, build, deploy and maintain delivery, and the long-term client relationships that led to the Techno Stationery role.',
    ],
  },
];

const projects = [
  {
    name: 'Ogent \u2014 hotel ERP AI agent',
    url: 'https://ogent.hotech.app',
    host: 'ogent.hotech.app',
    text: 'Spring AI MCP platform that makes the Otello ERP callable by AI agents: 167 typed tools, RAG on pgvector, human-approved writes, Claude / OpenAI-compatible / Gemini models, four client SDKs.',
    tech: 'Java 25 · Spring Boot 4 · MCP · pgvector',
  },
  {
    name: 'Mab ERP (founder)',
    text: '19-module ERP for Algerian businesses shipped as one Go binary with an embedded Vue 3 SPA: SCF accounting, IRG/CNAS payroll, G50/G29 tax filings, 100+ REST endpoints.',
    tech: 'Go · Vue 3 · PostgreSQL (pgx) · JWT',
  },
  {
    name: 'QuickKeep',
    url: 'https://quick-keep.web.app',
    host: 'quick-keep.web.app',
    text: 'Offline-first workspace for notes, tasks and projects with real-time multi-device sync, team invites, tiered share links, and Firestore rules covered by emulator tests.',
    tech: 'React 19 · Vite 8 · Tailwind v4 · Firebase · PWA',
  },
  {
    name: 'Domino Table',
    url: 'https://domino-table.web.app',
    host: 'domino-table.web.app',
    text: 'Installable score counter whose live multi-player scoring keeps working through a dropped connection; SEO and PageSpeed pass before release.',
    tech: 'React · TypeScript · Firebase · PWA',
  },
  {
    name: 'My Date',
    url: 'https://mydate-app.web.app',
    host: 'mydate-app.web.app',
    text: 'Turns any date into a historical voyage: multi-calendar conversion, live API feeds, archival timelines and Gemini-based synthesis.',
    tech: 'React · Vite · Firebase · Gemini API',
  },
  {
    name: 'GOD EYE',
    url: 'https://godseye-app.web.app',
    host: 'godseye-app.web.app',
    text: 'Evidence-verification platform (in development): live 67-page static front end, 120 hand-verified source links, strict CSP and HSTS.',
    tech: 'Next.js · TypeScript · Go',
  },
  {
    name: 'IT Collaborator',
    text: 'Networking and security training platform with network, alarm and IP-calculator simulators, progress tracking and Arabic/RTL support; web and Electron.',
    tech: 'React 19 · MUI 7 · Redux Toolkit · Firebase',
  },
  {
    name: 'MDM Application',
    text: 'Product and supplier master data with Azure AD single sign-on, role-based access and generated PPTX reports.',
    tech: 'React 19 · Node.js · Express · Azure MSAL',
  },
  {
    name: 'Noor Al Maarifa',
    url: 'https://www.nooralmaarifa.com',
    host: 'nooralmaarifa.com',
    text: 'Mobile-first, RTL-friendly website for an educational institute (2023), still live.',
    tech: 'React · TypeScript · Firebase',
  },
  {
    name: 'JSKit',
    url: 'https://jskit-app.web.app',
    host: 'jskit-app.web.app',
    text: 'Open-source Ext JS + Firebase ERP platform (2022) with 23+ business packages and runtime project switching.',
    tech: 'Sencha Ext JS · Firebase',
  },
];

const skills = [
  ['Languages', 'TypeScript, JavaScript (ES2023), PHP 8, Go, Java, SQL, HTML & CSS (including RTL)'],
  ['Front-end', 'React 18/19, Vue 3, Next.js, Ext JS 8 / Sencha, Syncfusion, Bryntum Scheduler, MUI, Tailwind CSS, Vite, PWA / Workbox'],
  ['Back-end & edge', 'Node.js / Express, Go (Fiber), Spring Boot / Spring AI, Cloudflare Workers + Hono, Firebase, REST API integration'],
  ['AI & agents', 'MCP servers, RAG (pgvector, bge-m3), Claude / OpenAI / Gemini APIs, Cloudflare Workers AI, Telegram bots'],
  ['Commerce & data', 'Magento 2.4 / Adobe Commerce, Akeneo PIM, MySQL / MariaDB, PostgreSQL, SQLite / D1, Firestore, Redis, Elasticsearch'],
  ['Quality & ops', 'Vitest, Playwright, Siesta, MSW, Docker, Kubernetes, Jenkins, GitHub Actions, Linux & Nginx, Cloudflare'],
];

const languages = 'Arabic (native) · French (professional) · English (professional)';

// ── Layout ─────────────────────────────────────────────────────────────────

const esc = (s) => s.replace(/&(?![a-z#0-9]+;)/gi, '&amp;');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${person.name} \u2014 Resume</title>
<meta name="author" content="${person.name}">
<style>
  @page { size: A4; margin: 13mm 14mm 14mm; }
  * { box-sizing: border-box; }
  :root { --ink: #0f172a; --body: #334155; --muted: #64748b; --rule: #e2e8f0; --accent: #1d4ed8; --accent2: #6d28d9; --tint: #eff6ff; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: var(--body); font-size: 8.7pt; line-height: 1.38; }
  a { color: inherit; text-decoration: none; }
  b { color: var(--ink); font-weight: 600; }

  header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding-bottom: 9px; border-bottom: 2px solid transparent;
    border-image: linear-gradient(90deg, var(--accent), var(--accent2)) 1; }
  h1 { margin: 0; white-space: nowrap; font-size: 23pt; line-height: 1.05; letter-spacing: -0.02em; color: var(--ink); font-weight: 700; }
  .title { margin-top: 3px; font-size: 11.5pt; font-weight: 600; color: var(--accent); }
  .focus { white-space: nowrap; margin-top: 1px; font-size: 8.6pt; color: var(--muted); }
  .contact { text-align: right; font-size: 8.4pt; line-height: 1.55; color: var(--body); white-space: nowrap; }
  .contact a { color: var(--accent); }

  h2 { margin: 9px 0 4px; font-size: 9pt; text-transform: uppercase; color: var(--accent); font-weight: 700;
    display: flex; align-items: center; gap: 8px; }
  h2::after { content: ''; flex: 1; height: 1px; background: var(--rule); }
  p.summary { margin: 0; }

  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 8px; }
  .stat { background: var(--tint); border-radius: 6px; padding: 5px 8px; break-inside: avoid; }
  .stat .v { font-size: 13pt; font-weight: 700; color: var(--accent); line-height: 1.1; }
  .stat .l { font-size: 7.4pt; color: var(--body); line-height: 1.3; }

  .job { break-inside: avoid; margin-bottom: 7px; }
  .job .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .job .role { font-size: 9.8pt; font-weight: 700; color: var(--ink); }
  .job .dates { font-size: 8.3pt; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .job .org { font-size: 8.4pt; color: var(--accent); font-weight: 600; }
  .job .org span { color: var(--muted); font-weight: 400; }
  ul { margin: 2px 0 0; padding-left: 13px; }
  li { margin: 1.5px 0; padding-left: 1px; }
  li::marker { color: var(--accent); }

  .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 10px; }
  .card { border: 1px solid var(--rule); border-left: 3px solid var(--accent); border-radius: 5px; padding: 4px 7px 5px; break-inside: avoid; }
  .card .n { font-weight: 700; color: var(--ink); font-size: 8.8pt; }
  .card .u { float: right; font-size: 7.6pt; color: var(--accent); }
  .card .t { font-size: 8.1pt; margin-top: 1px; }
  .card .k { font-size: 7.4pt; color: var(--muted); margin-top: 2px; }

  table.skills { width: 100%; border-collapse: collapse; }
  table.skills td { padding: 2px 0; vertical-align: top; }
  table.skills td:first-child { width: 92px; font-weight: 700; color: var(--ink); white-space: nowrap; padding-right: 8px; }
  .lang { margin: 0; }
  .keep { break-inside: avoid; }
  h2.newpage { break-before: page; margin-top: 0; }
</style></head><body>

<header>
  <div>
    <h1>${person.name}</h1>
    <div class="title">${person.title}</div>
    <div class="focus">${person.focus}</div>
  </div>
  <div class="contact">
    ${person.location}<br>
    <a href="mailto:${person.email}">${person.email}</a> · <a href="tel:${person.phone.replace(/\s/g, '')}">${person.phone}</a><br>
    ${person.links.map((l) => `<a href="${l.href}">${l.label}</a>`).join(' · ')}
  </div>
</header>

<h2>Profile</h2>
<p class="summary">${esc(summary)}</p>
<div class="stats">
  ${highlights.map((h) => `<div class="stat"><div class="v">${h.value}</div><div class="l">${esc(h.label)}</div></div>`).join('\n  ')}
</div>

<h2>Experience</h2>
${experience
  .map(
    (e) => `<div class="job">
  <div class="top"><span class="role">${esc(e.role)}</span><span class="dates">${e.dates}</span></div>
  <div class="org">${esc(e.org)} <span>· ${esc(e.meta)}</span></div>
  <ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
</div>`,
  )
  .join('\n')}

<h2 class="newpage">Selected projects</h2>
<div class="cards">
${projects
  .map(
    (p) => `<div class="card">${p.url ? `<a class="u" href="${p.url}">${p.host} \u2197</a>` : ''}<div class="n">${esc(p.name)}</div>
  <div class="t">${esc(p.text)}</div><div class="k">${esc(p.tech)}</div></div>`,
  )
  .join('\n')}
</div>

<div class="keep">
<h2>Skills</h2>
<table class="skills">${skills.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
</div>

<div class="keep">
<h2>Languages</h2>
<p class="lang">${languages}</p>
</div>
</body></html>`;

// ── Render ─────────────────────────────────────────────────────────────────

const htmlOut = process.argv.indexOf('--html');
if (htmlOut > -1 && process.argv[htmlOut + 1]) writeFileSync(process.argv[htmlOut + 1], html);

const CHROME =
  process.env.CHROME_PATH ||
  (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/usr/bin/google-chrome');

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({
    path: OUT,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font-family:'Segoe UI',Arial,sans-serif;font-size:7pt;color:#94a3b8;padding:0 14mm;display:flex;justify-content:space-between;">
      <span>${person.name} \u2014 Resume</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
} finally {
  await browser.close();
}
console.log(`Generated ${OUT} (${statSync(OUT).size} bytes)`);
