import type { ExperienceInput } from "@/hooks/useExperience";

/**
 * DATA POLICY — REAL EXPERIENCE ONLY
 * ----------------------------------
 * Every entry below reflects verifiable, real work:
 * dates, employers, and achievements are accurate and can be
 * backed by live URLs, repositories, or references.
 * Do NOT add invented roles, inflated metrics, or placeholder
 * achievements. If a number cannot be verified, do not state it.
 */

export const initialExperience: ExperienceInput[] = [
  {
    title: "Front-End Developer — Nava PMS (Hospitality)",
    company: "HoTech",
    companyUrl: "https://hotech.systems",
    companyLogo: "/hotech-logo.svg",
    location: "Remote",
    type: "contract",
    startDate: "2025-01-01",
    current: true,
    description:
      "Building the front-end of Nava PMS, a hospitality Property Management System integrated with the OREST hospitality API. Responsible for core operational UI — including the Syncfusion-based Room Rack (reservation timeline) — plus API integration layers and the automated testing stack.",
    achievements: [
      "Implemented the Room Rack reservation timeline with Syncfusion Scheduler — the operational heart of the PMS",
      "Built typed API integration layer over the OREST hospitality API",
      "Set up API mocking with MSW for reliable development and testing without live backends",
      "Established automated testing with Vitest (unit) and Playwright (end-to-end)",
      "Deliver features iteratively in close collaboration with the HoTech product team",
    ],
    technologies: [
      "React", "TypeScript", "Syncfusion", "MSW",
      "Vitest", "Playwright", "Vite", "REST APIs",
    ],
    skills: [
      "Frontend Architecture", "API Integration",
      "Automated Testing", "Component Design", "Hospitality Domain",
    ],
    responsibilities: [
      "Develop and maintain core PMS screens: room rack, reservations, and operational views",
      "Integrate the OREST hospitality API with typed client layers and error handling",
      "Maintain MSW mock layer mirroring the real API for offline development",
      "Write and maintain Vitest unit tests and Playwright E2E suites",
      "Collaborate with backend and product teams on API contracts and UX flows",
    ],
    projects: ["Nava PMS"],
    featured: true,
    disabled: false,
    priority: 100,
    icon: "🏨",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    title: "Hotel ERP Developer — WebEX (OWeb Cloud)",
    company: "HoTech",
    companyUrl: "https://hotech.systems",
    companyLogo: "/hotech-logo.svg",
    location: "Remote",
    type: "contract",
    startDate: "2017-08-01",
    current: true,
    description:
      "Longest-running engagement: build and evolve WebEX (OWeb Cloud), HoTech's multi-tenant hotel ERP front-end. An Ext JS 8 Classic SPA with 14+ business modules — front office, reservations, rooms, POS, sales, stock, accounting, HR, CRM and statistics — running on the OREST hospitality API and shipped to a public multi-tenant fleet.",
    achievements: [
      "Deliver the hotel ERP modules that run daily hotel operations (front office, reservations, rooms, POS, sales, stock, accounting, HR, CRM, statistics)",
      "Maintain the modular Sencha architecture — 14+ dynamically loaded feature packages over 3 shared core packages",
      "Own the OREST API integration layer (auth, request handling, error envelopes) reused by every module",
      "Embed the Bryntum Scheduler for planning/occupancy views and the Ogent AI assistant inside the ERP shell",
      "Integrate the WebCMS page-builder (8 CMS types) and slider system via cross-window auth and the tenant webkey gate",
      "Keep ~6,478 Siesta tests green and the release pipeline (npm/Sencha → Docker → Jenkins → Kubernetes) healthy",
    ],
    technologies: [
      "Ext JS 8 Classic", "Sencha Cmd 8", "JavaScript (ES6 → ES5)", "SASS",
      "Bryntum Scheduler", "Workbox", "Node.js", "Docker",
      "Jenkins", "Kubernetes", "REST APIs",
    ],
    skills: [
      "Ext JS / Sencha", "Enterprise Front-End Architecture",
      "Performance Optimisation", "Multi-Tenant Applications",
      "Build Tooling", "Hospitality Domain",
    ],
    responsibilities: [
      "Develop and maintain business modules and shared core packages in the OWeb Cloud SPA",
      "Own production build tooling and performance budgets (Sencha Cmd + npm scripts, Workbox, Brotli, font subsetting)",
      "Integrate the OREST API plus third-party widgets (Bryntum Scheduler, WebCMS page-builder)",
      "Address security and performance audit findings for an open-internet, multi-tenant deployment",
      "Maintain automated test coverage (Siesta) and release through Jenkins to Docker/Kubernetes",
    ],
    projects: ["WebEX (OWeb Cloud)"],
    featured: true,
    disabled: false,
    priority: 98,
    icon: "🛎️",
    createdAt: 1501545600000,
    updatedAt: Date.now(),
  },

  {
    title: "Lead E-commerce & Platform Developer",
    company: "Techno Stationery",
    companyUrl: "https://technostationery.com",
    companyLogo: "/technostationery-logo.webp",
    location: "Algeria",
    type: "full-time",
    startDate: "2022-01-01",
    current: true,
    description:
      "Own the full e-commerce and internal-platform stack for Techno Stationery, an Algerian stationery retailer. Run the live Magento 2.4 store (technostationery.com), the Akeneo PIM 6 product-information hub, an internal operations dashboard, and the open-source MAB Modules suite of 28 Magento extensions used in production.",
    achievements: [
      "Operate the live Magento 2.4 storefront at technostationery.com end to end",
      "Deployed and ran Akeneo PIM 6 (PHP 8.3) self-hosted as the central product-data hub, then moved it to Akeneo's SaaS (Cloud) edition",
      "Built the internal operations dashboard (dashboard.technostationery.com) unifying orders, catalog, and logistics tooling",
      "Authored and open-sourced the MAB Modules suite — 28 Magento 2.4 extensions (mounirtms.github.io)",
      "Integrated Yalidine shipping covering 165+ pickup centers across all 58 Algerian wilayas",
      "Manage hosting, deployments, security patching, and performance for all company platforms",
    ],
    technologies: [
      "Magento 2.4", "PHP 8.3", "Akeneo PIM 6", "MySQL",
      "JavaScript", "React", "Elasticsearch", "Linux",
    ],
    skills: [
      "E-commerce Development", "PIM / Catalog Architecture",
      "Magento Module Development", "Logistics Integration", "DevOps",
    ],
    responsibilities: [
      "Develop and maintain the Magento 2.4 storefront, theme, and custom modules",
      "Model and govern product data in Akeneo PIM 6 with Magento synchronization",
      "Build internal tools and dashboards for operations, orders, and logistics",
      "Integrate local shipping and payment providers (Yalidine and others)",
      "Handle server administration, deployments, backups, and security updates",
      "Maintain and publish the open-source MAB Modules extension suite",
    ],
    projects: [
      "TechnoStationery.com",
      "Akeneo PIM",
      "Operations Dashboard",
      "MAB Modules Suite",
    ],
    featured: true,
    disabled: false,
    priority: 95,
    icon: "🛒",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    title: "Founder & Architect — MabCoin",
    company: "MabCoin (Personal Venture)",
    companyUrl: "https://github.com/mounir1",
    companyLogo: "/mabcoin-logo.webp",
    location: "Remote",
    type: "freelance",
    startDate: "2025-07-01",
    current: true,
    description:
      "Designing and building MabCoin / Mab Arena, an edge-native reasoning-rating platform running entirely on Cloudflare Workers. Full-stack ownership: Hono API on Workers, D1 (SQLite) persistence, a Model Context Protocol (MCP) server exposing 12 tools, a Reasoning Session and Challenge Engine, and a Telegram developer console (@Mymabcoinbot).",
    achievements: [
      "Architected an edge-first reasoning-rating platform on Cloudflare Workers with Hono and D1",
      "Built an MCP server exposing 12 tools for AI-agent integration",
      "Shipped the @Mymabcoinbot Telegram bot as the developer console",
      "Implemented the Reasoning Session + Challenge Engine data model",
      "Maintains a CI quality gate passing 89/89 automated checks",
    ],
    technologies: [
      "Cloudflare Workers", "Hono", "D1 (SQLite)", "TypeScript",
      "Telegram Bot API", "MCP", "Vitest",
    ],
    skills: [
      "Edge Computing", "Serverless Architecture",
      "API Design", "Bot Development", "AI Tooling (MCP)",
    ],
    responsibilities: [
      "Design the overall edge architecture, data model, and API surface",
      "Develop and operate the Workers/Hono backend and D1 schema/migrations",
      "Build and maintain the MCP server and Telegram bot integration",
      "Keep the automated check suite green across every change",
    ],
    projects: ["MabCoin / Mab Arena"],
    featured: true,
    disabled: false,
    priority: 90,
    icon: "🪙",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    title: "Freelance Full-Stack Developer",
    company: "Independent",
    companyUrl: "https://linkedin.com/in/mounir1badi",
    companyLogo: "/mounir-icon.svg",
    location: "Algeria / Remote",
    type: "freelance",
    startDate: "2016-01-01",
    endDate: "2021-12-31",
    current: false,
    description:
      "Delivered websites and web applications for local businesses and organizations, growing from front-end work into full-stack development. Projects included the Noor Al Maarifa educational-association website (nooralmaarifa.com), Firebase-hosted tools such as JSKit, and various PHP/JavaScript builds.",
    achievements: [
      "Built and shipped nooralmaarifa.com for Noor Al Maarifa, an Algerian educational association — still live today",
      "Published JSKit (jskit-app.web.app), a developer utility toolkit on Firebase Hosting",
      "Progressed from front-end sites to complete full-stack delivery: design, build, deploy, and maintain",
      "Established long-term client relationships that led to the full-time Techno Stationery role",
    ],
    technologies: [
      "JavaScript", "PHP", "MySQL", "Firebase",
      "HTML/CSS", "WordPress", "jQuery", "Bootstrap",
    ],
    skills: [
      "Full-Stack Development", "Client Communication",
      "Web Design", "Hosting & Deployment", "Maintenance & Support",
    ],
    responsibilities: [
      "Gather requirements directly with clients and scope deliverables",
      "Design, develop, and deploy complete websites and small web apps",
      "Set up hosting, domains, and analytics for client projects",
      "Provide ongoing maintenance, content updates, and support",
    ],
    projects: ["Noor Al Maarifa", "JSKit"],
    featured: false,
    disabled: false,
    priority: 80,
    icon: "💼",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];
