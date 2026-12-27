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
import { projectPath, projectSlug } from "../../src/lib/project-slug";
import { OG_HEIGHT, OG_TYPE, OG_WIDTH, ogCardPath } from "../og/og-card";
import { metaDescription, pageTitle } from "../../src/lib/page-meta";
import { PROJECTS_INDEX_HEADING, PROJECTS_INDEX_INTRO, PROJECTS_INDEX_META, PROJECTS_INDEX_PATH } from "../../src/lib/projects-index-meta";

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
      // Google takes the site name shown in results from WebSite on the home page.
      "@type": "WebSite",
      "@id": `${SITE.url}/#website`,
      url: `${SITE.url}/`,
      name: SITE.name,
      alternateName: [`${SITE.name} Portfolio`, "mounir1.github.io"],
      inLanguage: "en",
      publisher: { "@id": `${SITE.url}/#person` },
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE.url}/#profile`,
      url: `${SITE.url}/`,
      name: `${SITE.name} — ${SITE.jobTitle}`,
      inLanguage: "en",
      isPartOf: { "@id": `${SITE.url}/#website` },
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
      ...(orgs.length
        ? { worksFor: orgs.map((e) => ({ "@type": "Organization", name: e.company, ...(e.companyUrl ? { url: e.companyUrl } : {}) })) }
        : {}),
      sameAs: SITE.sameAs,
    },
    {
      "@type": "ItemList",
      "@id": `${SITE.url}/#projects`,
      name: "Selected projects",
      itemListElement: projects.slice(0, 20).map((p, i) => {
        const live = publicUrl(p);
        const keywords = (p.technologies ?? []).slice(0, 8).join(", ");
        return {
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "CreativeWork",
            // Same @id as the project page's own node, so the two describe one thing.
            "@id": `${SITE.url}${projectPath(p.title)}#work`,
            name: p.title,
            description: p.description,
            url: `${SITE.url}${projectPath(p.title)}`,
            ...(live ? { sameAs: live } : {}),
            ...(p.category ? { genre: p.category } : {}),
            ...(keywords ? { keywords } : {}),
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
    "## About",
    "",
    `- Role: ${SITE.jobTitle}`,
    `- Location: ${SITE.locality}, ${SITE.country} (works remotely)`,
    `- Languages: ${SITE.languages.join(", ")}`,
    `- Core skills: ${[...new Set(initialSkills.filter((s) => !s.disabled && s.featured).map((s) => s.name))].slice(0, 24).join(", ")}`,
    `- Contact: ${SITE.email} or [book a call](${SITE.url}/#book)`,
    "",
    "## Sections",
    "",
    `- [Experience](${SITE.url}/#experience): roles, achievements and technologies.`,
    `- [Skills](${SITE.url}/#skills): proficiency by technology.`,
    `- [Projects](${SITE.url}${PROJECTS_INDEX_PATH}): every project on one page, by category, with live links and case notes.`,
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

/** A sitemap entry beyond the home and project pages; lastmod (YYYY-MM-DD) defaults to the build date. */
export type SitemapExtra = string | { path: string; lastmod?: string };

export function buildSitemap(lastmod: string, extraPaths: SitemapExtra[] = []): string {
  const url = (loc: string, priority: string, freq: string, mod = lastmod) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${mod}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Generated at build time (vite.config.ts → scripts/seo). The home page
       plus the projects index and one static page per visible project; Google ignores #fragments. -->
${[
  url(`${SITE.url}/`, "1.0", "weekly"),
  url(`${SITE.url}${PROJECTS_INDEX_PATH}`, "0.8", "weekly"),
  ...visibleProjects().map((p) => url(`${SITE.url}${projectPath(p.title)}`, "0.7", "monthly")),
  ...extraPaths.map((e) => (typeof e === "string" ? { path: e } : e)).map((e) => url(`${SITE.url}${e.path}`, "0.6", "monthly", e.lastmod || lastmod)),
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

export const absolute = (src: string) => (src.startsWith("http") ? src : `${SITE.url}${src.startsWith("/") ? "" : "/"}${src}`);

function projectJsonLd(p: SeedProject): string {
  const path = projectPath(p.title);
  const url = publicUrl(p);
  const keywords = (p.technologies ?? []).join(", ");
  const person = { "@type": "Person", "@id": `${SITE.url}/#person`, name: SITE.name, url: SITE.url };
  const graph = [
    {
      "@type": "CreativeWork",
      "@id": `${SITE.url}${path}#work`,
      name: p.title,
      headline: p.title,
      description: p.longDescription || p.description,
      url: `${SITE.url}${path}`,
      mainEntityOfPage: `${SITE.url}${path}`,
      inLanguage: "en",
      ...(p.image ? { image: absolute(p.image) } : {}),
      ...(p.category ? { genre: p.category } : {}),
      ...(keywords ? { keywords } : {}),
      ...(p.startDate ? { dateCreated: p.startDate } : {}),
      ...(url ? { sameAs: url } : {}),
      author: person,
      creator: { "@id": person["@id"] },
      isPartOf: { "@type": "WebSite", "@id": `${SITE.url}/#website`, name: SITE.name, url: `${SITE.url}/` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Projects", item: `${SITE.url}${PROJECTS_INDEX_PATH}` },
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
    `<a href="${SITE.url}${PROJECTS_INDEX_PATH}">All projects</a>`,
    `<a href="${SITE.url}/#book">Book a call</a>`,
  ].filter(Boolean);
  const facts = [p.role && `Role: ${esc(p.role)}`, p.duration && `Duration: ${esc(p.duration)}`, `Category: ${esc(p.category)}`]
    .filter(Boolean)
    .join(" · ");
  return `<main id="seo-fallback" style="max-width:52rem;margin:0 auto;padding:2.5rem 1.25rem;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.65;">
      <p><a href="${SITE.url}/">${esc(SITE.name)}</a> › <a href="${SITE.url}${PROJECTS_INDEX_PATH}">Projects</a></p>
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

/**
 * Rewrites the home page head for a sub-page (project or blog post): title,
 * description, canonical, Open Graph / Twitter tags and hreflang all point at
 * the page itself. Title and description are plain text; they are escaped
 * here. Profile-only tags and the home page's LCP preload are removed. A
 * generated share card (`card`, from ogCardPath) wins over `image` and carries
 * its 1200×630 JPEG size; the default image keeps its known size; any other
 * image only gets an alt text, since its size is not known at build time.
 */
export function rewriteSubpageHead(
  baseHtml: string,
  page: { kind: string; title: string; description: string; url: string; image?: string; card?: string; imageAlt: string },
): string {
  const sub = (html: string, re: RegExp, value: string) => {
    if (!re.test(html)) throw new Error(`${page.kind} page template is missing ${re}`);
    return html.replace(re, () => value);
  };
  const title = esc(page.title);
  const desc = esc(page.description);
  const image = page.card ? absolute(page.card) : page.image ? absolute(page.image) : SITE.image;
  const alt = esc(page.imageAlt);
  let html = baseHtml;
  html = sub(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = sub(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
  html = sub(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${page.url}">`);
  html = sub(html, /<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">');
  html = sub(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${page.url}">`);
  html = sub(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`);
  html = sub(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${desc}">`);
  html = sub(html, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${image}">`);
  html = sub(html, /<meta name="twitter:url" content="[^"]*">/, `<meta name="twitter:url" content="${page.url}">`);
  html = sub(html, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${title}">`);
  html = sub(html, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${desc}">`);
  html = sub(html, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${image}">`);
  // Profile-only tags and the home-page LCP preload do not belong on a sub-page.
  html = html.replace(/\s*<meta property="profile:[^"]+" content="[^"]*">/g, "");
  html = html.replace(/\s*<link rel="preload" as="image" href="\/profile\.webp"[^>]*>/, "");
  // Size/type tags describe the card or og-image.jpg, never a page's own image; the alt text is per page.
  if (page.card) html = withCardTags(html);
  else if (page.image) html = html.replace(/\s*<meta property="og:image:(width|height|type)" content="[^"]*">/g, "");
  html = html.replace(/<meta property="og:image:alt" content="[^"]*">/, () => `<meta property="og:image:alt" content="${alt}">`);
  html = html.replace(/<meta name="twitter:image:alt" content="[^"]*">/, () => `<meta name="twitter:image:alt" content="${alt}">`);
  // hreflang must name this page: pointing at "/" says the page is a copy of home.
  html = html.replace(/(<link rel="alternate" hreflang="[^"]+" href=")[^"]*(">)/g, (_m, a: string, b: string) => `${a}${page.url}${b}`);
  return html;
}

/** Sets og:image:width/height/type to the generated card's and twitter:card to the large preview, adding missing tags. */
export function withCardTags(html: string): string {
  const tags: Array<[string, string, string]> = [
    ["property", "og:image:width", String(OG_WIDTH)],
    ["property", "og:image:height", String(OG_HEIGHT)],
    ["property", "og:image:type", OG_TYPE],
    ["name", "twitter:card", "summary_large_image"],
  ];
  for (const [attr, key, value] of tags) {
    const tag = `<meta ${attr}="${key}" content="${value}">`;
    const re = new RegExp(`<meta ${attr}="${key.replace(/[.:]/g, "\\$&")}" content="[^"]*">`);
    const anchor = attr === "name" ? /<meta name="twitter:image" content="[^"]*">/ : /<meta property="og:image" content="[^"]*">/;
    if (re.test(html)) html = html.replace(re, () => tag);
    else html = html.replace(anchor, (m) => (attr === "name" ? `${tag}\n    ${m}` : `${m}\n    ${tag}`));
  }
  return html;
}

/**
 * dist/admin/index.html: the app shell at /admin, so GitHub Pages answers 200
 * instead of 404 + the 404.html redirect hop. Never indexed (robots.txt also
 * disallows /admin), and none of the home page's SEO payload: no JSON-LD, no
 * crawler fallback, no profile-photo preload.
 */
export function buildAdminPage(baseHtml: string): string {
  return buildNoindexShell(baseHtml, { path: "/admin", title: `Admin — ${SITE.name}` });
}

/**
 * dist/testimonial/index.html: the unlisted page the owner sends to clients.
 * Same noindex shell as /admin, with its own title and social preview text so
 * the link looks right when pasted into LinkedIn or a chat.
 */
export function buildTestimonialPage(baseHtml: string): string {
  const title = `Share your feedback — ${SITE.name}`;
  const description = `Worked with ${SITE.name}? A few sentences about the project help future clients decide.`;
  let html = buildNoindexShell(baseHtml, { path: "/testimonial/", title });
  for (const prop of ["og:title", "twitter:title"]) {
    html = html.replace(new RegExp(`(<meta (?:property|name)="${prop}" content=")[^"]*(">)`), (_m, a: string, b: string) => `${a}${title}${b}`);
  }
  for (const prop of ["description", "og:description", "twitter:description"]) {
    html = html.replace(new RegExp(`(<meta (?:property|name)="${prop}" content=")[^"]*(">)`), (_m, a: string, b: string) => `${a}${description}${b}`);
  }
  return html;
}

function buildNoindexShell(baseHtml: string, page: { path: string; title: string }): string {
  const sub = (html: string, re: RegExp, value: string) => {
    if (!re.test(html)) throw new Error(`${page.path} page template is missing ${re}`);
    return html.replace(re, () => value);
  };
  const url = `${SITE.url}${page.path}`;
  let html = baseHtml;
  html = sub(html, /<title>[^<]*<\/title>/, `<title>${page.title}</title>`);
  html = sub(html, /<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
  html = sub(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  html = html.replace(/<meta name="twitter:url" content="[^"]*">/, `<meta name="twitter:url" content="${url}">`);
  html = sub(html, /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
  html = sub(html, /<main id="seo-fallback"[\s\S]*?<\/main>/, "");
  html = html.replace(/\s*<link rel="preload" as="image" href="\/profile\.webp"[^>]*>/, "");
  return html;
}

/**
 * One static HTML file per visible project, derived from the built home page:
 * same app bundle (React then renders the /projects/:slug route), but its own
 * title, description, canonical, social tags, JSON-LD and crawler text.
 */
export function buildProjectPages(baseHtml: string, preloadChunks: string[] = []): Array<{ path: string; html: string }> {
  const preloads = preloadChunks.map((f) => `    <link rel="modulepreload" crossorigin href="/${f}">`).join("\n");
  return visibleProjects().map((p) => {
    const path = projectPath(p.title);
    let html = rewriteSubpageHead(baseHtml, {
      kind: "project",
      title: pageTitle(p.title),
      description: metaDescription(p.description),
      url: `${SITE.url}${path}`,
      image: p.image || undefined,
      card: ogCardPath("project", projectSlug(p.title)),
      imageAlt: `${p.title} · project by ${SITE.name}`,
    });
    const sub = (h: string, re: RegExp, value: string) => {
      if (!re.test(h)) throw new Error(`project page template is missing ${re}`);
      return h.replace(re, () => value);
    };
    html = sub(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">\n${projectJsonLd(p)}\n    </script>`);
    html = sub(html, /<main id="seo-fallback"[\s\S]*?<\/main>/, projectFallback(p));
    if (preloads) html = html.replace("</head>", () => `${preloads}\n  </head>`);
    return { path, html };
  });
}

/** /projects/: CollectionPage (the page) + ItemList (every project page) + breadcrumbs. */
export function projectsIndexJsonLd(): string {
  const projects = visibleProjects();
  const url = `${SITE.url}${PROJECTS_INDEX_PATH}`;
  const graph = [
    {
      "@type": "CollectionPage",
      "@id": `${url}#page`,
      url,
      name: PROJECTS_INDEX_META.title,
      description: PROJECTS_INDEX_META.description,
      inLanguage: "en",
      isPartOf: { "@type": "WebSite", "@id": `${SITE.url}/#website`, name: SITE.name, url: `${SITE.url}/` },
      about: { "@type": "Person", "@id": `${SITE.url}/#person`, name: SITE.name, url: SITE.url },
      mainEntity: { "@id": `${url}#list` },
      breadcrumb: { "@id": `${url}#breadcrumb` },
    },
    {
      "@type": "ItemList",
      "@id": `${url}#list`,
      name: "Projects",
      numberOfItems: projects.length,
      itemListElement: projects.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE.url}${projectPath(p.title)}`,
        name: p.title,
      })),
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Projects", item: url },
      ],
    },
  ];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2).replace(/</g, "\\u003c");
}

/** Crawler text for /projects/: every visible project as a link, grouped by category. */
export function projectsIndexFallback(): string {
  const projects = visibleProjects();
  const byCategory = new Map<string, SeedProject[]>();
  for (const p of projects) byCategory.set(p.category || "Other", [...(byCategory.get(p.category || "Other") ?? []), p]);
  const groups = [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([category, list]) => `<h2>${esc(category)}</h2>
      <ul>
        ${list.map((p) => `<li><a href="${projectPath(p.title)}">${esc(p.title)}</a> — ${esc(p.description)}</li>`).join("\n        ")}
      </ul>`,
    )
    .join("\n      ");
  return `<main id="seo-fallback" style="max-width:52rem;margin:0 auto;padding:2.5rem 1.25rem;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.65;">
      <p><a href="${SITE.url}/">${esc(SITE.name)}</a> › Projects</p>
      <h1 style="font-size:1.9rem;margin:0 0 .5rem;">${esc(PROJECTS_INDEX_HEADING)}</h1>
      <p>${esc(PROJECTS_INDEX_INTRO)}</p>
      ${groups}
      <p><a href="${SITE.url}/">Home</a> · <a href="${SITE.url}/#book">Book a call</a></p>
    </main>`;
}

/**
 * dist/projects/index.html, derived from the built home page like the project
 * pages: its own head, a collection JSON-LD graph and crawler text, and the
 * ProjectsIndex route chunk preloaded so the app takes over without a spinner.
 */
export function buildProjectsIndexPage(baseHtml: string, preloadChunks: string[] = []): { path: string; html: string } {
  const sub = (h: string, re: RegExp, value: string) => {
    if (!re.test(h)) throw new Error(`projects index template is missing ${re}`);
    return h.replace(re, () => value);
  };
  let html = rewriteSubpageHead(baseHtml, {
    kind: "projects index",
    title: PROJECTS_INDEX_META.title,
    description: PROJECTS_INDEX_META.description,
    url: `${SITE.url}${PROJECTS_INDEX_PATH}`,
    imageAlt: `Selected projects · ${SITE.name}`,
    card: ogCardPath("page", "projects"),
  });
  // A list of work is a website page, not an article.
  html = html.replace(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="website">');
  html = sub(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">\n${projectsIndexJsonLd()}\n    </script>`);
  html = sub(html, /<main id="seo-fallback"[\s\S]*?<\/main>/, projectsIndexFallback());
  const preloads = preloadChunks.map((f) => `    <link rel="modulepreload" crossorigin href="/${f}">`).join("\n");
  if (preloads) html = html.replace("</head>", () => `${preloads}\n  </head>`);
  return { path: PROJECTS_INDEX_PATH, html };
}
