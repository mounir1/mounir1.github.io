/**
 * Build-time SEO content, generated from the same seed data the site renders
 * (src/data). Used by the Vite plugin in vite.config.ts to fill index.html's
 * crawler fallback and JSON-LD, and to write llms.txt and sitemap.xml, so none
 * of them can drift from the portfolio again.
 *
 * Only relative, type-only imports from src/: this file runs inside Vite's
 * config loader, where the "@/" alias does not exist yet.
 */
import { initialProjects } from "../../src/data/initial-projects";
import { initialExperience } from "../../src/data/initial-experience";
import { initialSkills } from "../../src/data/initial-skills";
import { projectPath } from "../../src/lib/project-slug";

export const SITE = {
  url: "https://mounir1.github.io",
  name: "Mounir Abderrahmani",
  jobTitle: "Senior Full-Stack Developer & Software Architect",
  email: "mounir.webdev@gmail.com",
  locality: "Algiers",
  country: "Algeria",
  image: "https://mounir1.github.io/og-image.jpg",
  sameAs: ["https://linkedin.com/in/mounir1badi", "https://github.com/mounir1", "https://github.com/mounirtms"],
  description:
    "Senior full-stack developer with 10+ years building hotel ERP and PMS front-ends (Ext JS, React), Magento 2 e-commerce and enterprise integrations. Based in Algeria, working remotely.",
  languages: ["Amazigh", "Arabic", "English", "French", "Turkish", "Russian"],
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const visibleProjects = () =>
  [...initialProjects].filter((p) => !p.disabled).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

const publicUrl = (p: { liveUrl?: string; githubUrl?: string }) => p.liveUrl || p.githubUrl || "";

const year = (d?: string) => (d ? d.slice(0, 4) : "");

/** Static HTML that sits inside #root until React replaces it. */
export function renderFallbackHtml(): string {
  const projects = visibleProjects();
  const experience = initialExperience.filter((e) => !e.disabled);
  const skills = [...new Set(initialSkills.filter((s) => !s.disabled && s.featured).map((s) => s.name))].slice(0, 24);

  const exp = experience
    .map(
      (e) =>
        `<li><strong>${esc(e.title)}</strong> — ${esc(e.company)} (${year(e.startDate)}–${e.current ? "present" : year(e.endDate)}). ${esc(e.description)}</li>`,
    )
    .join("\n        ");

  const proj = projects
    .map((p) => {
      const url = publicUrl(p);
      const live = url ? ` (<a href="${esc(url)}">${p.liveUrl ? "live site" : "source"}</a>)` : "";
      return `<li><a href="${projectPath(p.title)}">${esc(p.title)}</a> — ${esc(p.description)}${live}</li>`;
    })
    .join("\n        ");

  return `<main id="seo-fallback" style="max-width:52rem;margin:0 auto;padding:2.5rem 1.25rem;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.65;">
      <h1 style="font-size:1.9rem;margin:0 0 .5rem;">${esc(SITE.name)} — ${esc(SITE.jobTitle)}</h1>
      <p>${esc(SITE.description)}</p>
      <h2>Experience</h2>
      <ul>
        ${exp}
      </ul>
      <h2>Selected projects</h2>
      <ul>
        ${proj}
      </ul>
      <h2>Skills</h2>
      <p>${skills.map(esc).join(" · ")}</p>
      <h2>Contact</h2>
      <p>Email: <a href="mailto:${SITE.email}">${SITE.email}</a> · <a href="${SITE.sameAs[0]}">LinkedIn</a> · <a href="${SITE.sameAs[1]}">GitHub</a> · <a href="${SITE.url}/#book">Book a call</a></p>
    </main>`;
}

/** schema.org graph: ProfilePage → Person (+ roles, skills) and the project list. */
export function buildJsonLd(): string {
  const projects = visibleProjects();
  const current = initialExperience.filter((e) => e.current && !e.disabled);
  const orgs = [...new Map(current.map((e) => [e.company, e])).values()];
  const graph = [
    {
      "@type": "ProfilePage",
      "@id": `${SITE.url}/#profile`,
      url: `${SITE.url}/`,
      name: `${SITE.name} — ${SITE.jobTitle}`,
      inLanguage: "en",
      mainEntity: { "@id": `${SITE.url}/#person` },
      hasPart: { "@id": `${SITE.url}/#projects` },
    },
    {
      "@type": "Person",
      "@id": `${SITE.url}/#person`,
      name: SITE.name,
      jobTitle: SITE.jobTitle,
      description: SITE.description,
      url: SITE.url,
      image: SITE.image,
      email: `mailto:${SITE.email}`,
      address: { "@type": "PostalAddress", addressLocality: SITE.locality, addressCountry: "DZ" },
      knowsLanguage: SITE.languages,
      knowsAbout: [...new Set(initialSkills.filter((s) => !s.disabled && s.featured).map((s) => s.name))],
      worksFor: orgs.map((e) => ({ "@type": "Organization", name: e.company, ...(e.companyUrl ? { url: e.companyUrl } : {}) })),
      sameAs: SITE.sameAs,
    },
    {
      "@type": "ItemList",
      "@id": `${SITE.url}/#projects`,
      name: "Selected projects",
      itemListElement: projects.slice(0, 20).map((p, i) => {
        const url = publicUrl(p);
        return {
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "CreativeWork",
            name: p.title,
            description: p.description,
            ...(url ? { url } : {}),
            genre: p.category,
            keywords: (p.technologies ?? []).slice(0, 8).join(", "),
            creator: { "@id": `${SITE.url}/#person` },
          },
        };
      }),
    },
  ];
  // "<" escaped so text can never close the surrounding <script>.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2).replace(/</g, "\\u003c");
}

export function buildLlmsTxt(): string {
  const projects = visibleProjects();
  const lines = [
    `# ${SITE.name} — ${SITE.jobTitle}`,
    "",
    `> ${SITE.description}`,
    "",
    "## Sections",
    "",
    `- [Experience](${SITE.url}/#experience): roles, achievements and technologies.`,
    `- [Skills](${SITE.url}/#skills): proficiency by technology.`,
    `- [Projects](${SITE.url}/#projects): selected work with live links and case notes.`,
    `- [Book a call](${SITE.url}/#book): pick a time for a 15–60 minute video or phone call.`,
    `- [CV (PDF)](${SITE.url}/Mounir_Abderrahmani_Resume.pdf)`,
    "",
    "## Experience",
    "",
    ...initialExperience
      .filter((e) => !e.disabled)
      .map((e) => `- ${e.title} — ${e.company} (${year(e.startDate)}–${e.current ? "present" : year(e.endDate)})`),
    "",
    "## Projects",
    "",
    ...projects.map((p) => {
      const url = publicUrl(p);
      return `- [${p.title}](${SITE.url}${projectPath(p.title)}): ${p.description}${url ? ` Live: ${url}` : ""}`;
    }),
    "",
    "## Profiles",
    "",
    ...SITE.sameAs.map((u) => `- ${u}`),
    `- Email: ${SITE.email}`,
    "",
  ];
  return lines.join("\n");
}

export function buildSitemap(lastmod: string, extraPaths: string[] = []): string {
  const url = (loc: string, priority: string, freq: string) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Generated at build time (vite.config.ts → scripts/seo). The home page
       plus one static page per visible project; Google ignores #fragments. -->
${[
  url(`${SITE.url}/`, "1.0", "weekly"),
  ...visibleProjects().map((p) => url(`${SITE.url}${projectPath(p.title)}`, "0.7", "monthly")),
  ...extraPaths.map((p) => url(`${SITE.url}${p}`, "0.6", "monthly")),
].join("\n")}
</urlset>
`;
}

/**
 * Replaces the <!--seo:NAME--> … <!--/seo:NAME--> region, markers included:
 * the JSON-LD region sits inside a <script>, where a leftover comment would
 * make the JSON invalid.
 */
export function fillRegion(html: string, name: string, content: string): string {
  const re = new RegExp(`<!--seo:${name}-->[\\s\\S]*?<!--/seo:${name}-->`);
  if (!re.test(html)) throw new Error(`index.html is missing the <!--seo:${name}--> region`);
  return html.replace(re, () => content);
}

type SeedProject = (typeof initialProjects)[number];

const absolute = (src: string) => (src.startsWith("http") ? src : `${SITE.url}${src.startsWith("/") ? "" : "/"}${src}`);

function projectJsonLd(p: SeedProject): string {
  const path = projectPath(p.title);
  const url = publicUrl(p);
  const graph = [
    {
      "@type": "CreativeWork",
      "@id": `${SITE.url}${path}#work`,
      name: p.title,
      headline: p.title,
      description: p.longDescription || p.description,
      url: `${SITE.url}${path}`,
      ...(p.image ? { image: absolute(p.image) } : {}),
      genre: p.category,
      keywords: (p.technologies ?? []).join(", "),
      ...(p.startDate ? { dateCreated: p.startDate } : {}),
      ...(url ? { sameAs: url } : {}),
      creator: { "@type": "Person", "@id": `${SITE.url}/#person`, name: SITE.name, url: SITE.url },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Projects", item: `${SITE.url}/#projects` },
        { "@type": "ListItem", position: 3, name: p.title, item: `${SITE.url}${path}` },
      ],
    },
  ];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2).replace(/</g, "\\u003c");
}

function projectFallback(p: SeedProject): string {
  const list = (title: string, items?: string[]) =>
    items?.length ? `<h2>${title}</h2>\n      <ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  const links = [
    p.liveUrl && `<a href="${esc(p.liveUrl)}">Live site</a>`,
    p.githubUrl && `<a href="${esc(p.githubUrl)}">Source code</a>`,
    `<a href="${SITE.url}/#projects">All projects</a>`,
    `<a href="${SITE.url}/#book">Book a call</a>`,
  ].filter(Boolean);
  const facts = [p.role && `Role: ${esc(p.role)}`, p.duration && `Duration: ${esc(p.duration)}`, `Category: ${esc(p.category)}`]
    .filter(Boolean)
    .join(" · ");
  return `<main id="seo-fallback" style="max-width:52rem;margin:0 auto;padding:2.5rem 1.25rem;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.65;">
      <p><a href="${SITE.url}/">${esc(SITE.name)}</a> › Projects</p>
      <h1 style="font-size:1.9rem;margin:0 0 .5rem;">${esc(p.title)}</h1>
      <p>${facts}</p>
      <p>${esc(p.longDescription || p.description)}</p>
      ${list("Highlights", p.achievements)}
      ${list("Challenges", p.challenges)}
      ${list("Solutions", p.solutions)}
      <h2>Stack</h2>
      <p>${(p.technologies ?? []).map(esc).join(" · ")}</p>
      <p>${links.join(" · ")}</p>
    </main>`;
}

const metaDescription = (text: string) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 155) return clean;
  const cut = clean.slice(0, 154);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

/**
 * One static HTML file per visible project, derived from the built home page:
 * same app bundle (React then renders the /projects/:slug route), but its own
 * title, description, canonical, social tags, JSON-LD and crawler text.
 */
/**
 * dist/admin/index.html: the app shell at /admin, so GitHub Pages answers 200
 * instead of 404 + the 404.html redirect hop. Never indexed (robots.txt also
 * disallows /admin), and none of the home page's SEO payload: no JSON-LD, no
 * crawler fallback, no profile-photo preload.
 */
export function buildAdminPage(baseHtml: string): string {
  const sub = (html: string, re: RegExp, value: string) => {
    if (!re.test(html)) throw new Error(`admin page template is missing ${re}`);
    return html.replace(re, () => value);
  };
  let html = baseHtml;
  html = sub(html, /<title>[^<]*<\/title>/, `<title>Admin — ${SITE.name}</title>`);
  html = sub(html, /<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
  html = sub(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${SITE.url}/admin">`);
  html = sub(html, /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
  html = sub(html, /<main id="seo-fallback"[\s\S]*?<\/main>/, "");
  html = html.replace(/\s*<link rel="preload" as="image" href="\/profile\.webp"[^>]*>/, "");
  return html;
}

export function buildProjectPages(baseHtml: string, preloadChunks: string[] = []): Array<{ path: string; html: string }> {
  const preloads = preloadChunks.map((f) => `    <link rel="modulepreload" crossorigin href="/${f}">`).join("\n");
  return visibleProjects().map((p) => {
    const path = projectPath(p.title);
    const url = `${SITE.url}${path}`;
    const title = esc(`${p.title} — ${SITE.name}`);
    const desc = esc(metaDescription(p.description));
    const image = p.image ? absolute(p.image) : SITE.image;
    const sub = (html: string, re: RegExp, value: string) => {
      if (!re.test(html)) throw new Error(`project page template is missing ${re}`);
      return html.replace(re, () => value);
    };
    let html = baseHtml;
    html = sub(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
    html = sub(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
    html = sub(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
    html = sub(html, /<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">');
    html = sub(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
    html = sub(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`);
    html = sub(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${desc}">`);
    html = sub(html, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${image}">`);
    html = sub(html, /<meta name="twitter:url" content="[^"]*">/, `<meta name="twitter:url" content="${url}">`);
    html = sub(html, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${title}">`);
    html = sub(html, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${desc}">`);
    html = sub(html, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${image}">`);
    // Profile-only tags and the home-page LCP preload do not belong on a project page.
    html = html.replace(/\s*<meta property="profile:[^"]+" content="[^"]*">/g, "");
    html = html.replace(/\s*<meta property="og:image:(width|height|alt|type)" content="[^"]*">/g, "");
    html = html.replace(/\s*<link rel="preload" as="image" href="\/profile\.webp"[^>]*>/, "");
    html = sub(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">\n${projectJsonLd(p)}\n    </script>`);
    html = sub(html, /<main id="seo-fallback"[\s\S]*?<\/main>/, projectFallback(p));
    if (preloads) html = html.replace("</head>", () => `${preloads}\n  </head>`);
    return { path, html };
  });
}
