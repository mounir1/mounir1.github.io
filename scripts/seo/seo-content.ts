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
      const title = url ? `<a href="${esc(url)}">${esc(p.title)}</a>` : esc(p.title);
      return `<li>${title} — ${esc(p.description)}</li>`;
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
      return url ? `- [${p.title}](${url}): ${p.description}` : `- ${p.title}: ${p.description}`;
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

export function buildSitemap(lastmod: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Generated at build time (vite.config.ts → scripts/seo). Single-page site:
       only the canonical URL; Google ignores #fragments. -->
  <url>
    <loc>${SITE.url}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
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
