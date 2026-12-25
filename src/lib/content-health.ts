/**
 * Content health: pure checks over the data the admin already loads, so the
 * Overview can list stale or leaky content (a roadmap full of past quarters,
 * a local file path pasted into a project description) before a visitor
 * finds it. Every issue carries a stable id (for React keys and tests) and a
 * target: the admin tab to open and, when there is one, the item to edit.
 *
 * No Firestore, no React: everything here is plain data in, plain data out.
 */
import type { Project } from "@/hooks/useProjects";
import type { UpcomingProject } from "@/hooks/useUpcoming";
import type { PortfolioLink } from "@/hooks/useLinks";
import type { SiteSettings } from "@/hooks/useSettings";
import type { Post } from "@/lib/blog";
import { formatTarget, isTargetPast, targetEnd } from "@/lib/roadmap";
import { projectSlug } from "@/lib/project-slug";

export type HealthSeverity = "warning" | "info";

export type HealthTab = "projects" | "upcoming" | "links" | "blog" | "settings";

export interface HealthIssue {
  /** Stable across renders: `<check>:<item id>`. */
  id: string;
  severity: HealthSeverity;
  title: string;
  detail: string;
  target: { tab: HealthTab; itemId?: string };
}

const DAY = 86_400_000;
export const MIN_DESCRIPTION = 80;
export const STALE_DRAFT_DAYS = 30;

const label = (s: string | undefined, fallback: string) => s?.trim() || fallback;

// ── Internal-looking text ───────────────────────────────────────────────────

const INTERNAL_PATTERNS: RegExp[] = [
  /\b[A-Za-z]:\\[^\s"'<>]*/,                                  // C:\projects\…
  /(?:^|[\s"'(=])\/(?:home|Users|tmp|var|mnt|root|opt)\/[^\s"'<>)]*/, // /home/me/…
  /\bfile:\/\/\S*/i,
  /\bTODO\.md\b/i,
  /\blocalhost(?::\d+)?\b/i,
  /\b127\.0\.0\.1(?::\d+)?\b/,
  /\bseed_\w*/i,
  /\blorem\b/i,
  /\bTBD\b/i,
];

/** The first piece of text that looks internal or placeholder, or null. */
export function findInternalText(text: string | undefined): string | null {
  if (!text) return null;
  for (const re of INTERNAL_PATTERNS) {
    const m = re.exec(text);
    if (m) return m[0].trim().slice(0, 60);
  }
  return null;
}

// ── Roadmap ─────────────────────────────────────────────────────────────────

export function checkRoadmap(items: UpcomingProject[], now = Date.now()): HealthIssue[] {
  const issues: HealthIssue[] = [];
  for (const u of items) {
    const name = label(u.title, "Untitled roadmap item");
    const target = { tab: "upcoming" as const, itemId: u.id };
    const raw = u.targetDate?.trim() ?? "";
    if (raw && targetEnd(raw) === null) {
      issues.push({
        id: `roadmap-target-unreadable:${u.id}`, severity: "warning", target,
        title: `“${name}” has an unreadable target date`,
        detail: `“${raw}” is not a year, quarter (2027-Q2), month (2027-06) or day — the public roadmap can’t show it.`,
      });
    } else if (isTargetPast(raw, now)) {
      issues.push({
        id: `roadmap-target-past:${u.id}`, severity: "warning", target,
        title: `“${name}” target ${formatTarget(raw)} has passed`,
        detail: "Move the date forward, or mark it shipped and move it to Projects.",
      });
    }
    const leak = findInternalText(`${u.title ?? ""}\n${u.description ?? ""}`);
    if (leak) {
      issues.push({
        id: `roadmap-internal-text:${u.id}`, severity: "warning", target,
        title: `“${name}” contains internal-looking text`,
        detail: `Found “${leak}”: placeholder or local text visitors shouldn’t see.`,
      });
    }
  }
  return issues;
}

// ── Projects ────────────────────────────────────────────────────────────────

const projectText = (p: Project) =>
  [
    p.title, p.description, p.longDescription, p.role,
    ...(p.achievements ?? []), ...(p.challenges ?? []), ...(p.solutions ?? []),
    p.image, p.logo, p.liveUrl, p.githubUrl, p.demoUrl, p.caseStudyUrl,
  ].filter(Boolean).join("\n");

/** Checks visible projects only: hidden ones never reach the public site. */
export function checkProjects(projects: Project[]): HealthIssue[] {
  const issues: HealthIssue[] = [];
  const visible = projects.filter((p) => !p.disabled);

  for (const p of visible) {
    const name = label(p.title, "Untitled project");
    const target = { tab: "projects" as const, itemId: p.id };

    if (!p.image?.trim() && !p.logo?.trim()) {
      issues.push({
        id: `project-no-visual:${p.id}`, severity: "warning", target,
        title: `“${name}” has no image or logo`,
        detail: "Its card falls back to a placeholder. Add a screenshot or a logo.",
      });
    }
    const desc = p.description?.trim() ?? "";
    if (desc.length < MIN_DESCRIPTION) {
      issues.push({
        id: `project-short-description:${p.id}`, severity: "info", target,
        title: `“${name}” has a short description`,
        detail: `${desc.length} characters — aim for at least ${MIN_DESCRIPTION} so the card says what it does.`,
      });
    }
    if (!p.longDescription?.trim()) {
      issues.push({
        id: `project-no-long-description:${p.id}`, severity: "info", target,
        title: `“${name}” has no long description`,
        detail: "The project page has only the short blurb to show.",
      });
    }
    if ((p.status === "active" || p.status === "completed") &&
        !p.liveUrl?.trim() && !p.githubUrl?.trim() && !p.demoUrl?.trim()) {
      issues.push({
        id: `project-no-link:${p.id}`, severity: "warning", target,
        title: `“${name}” is ${p.status} but has no link`,
        detail: "Add a live, demo or GitHub URL so visitors can see it.",
      });
    }
    const leak = findInternalText(projectText(p));
    if (leak) {
      issues.push({
        id: `project-internal-text:${p.id}`, severity: "warning", target,
        title: `“${name}” contains internal-looking text`,
        detail: `Found “${leak}”: a local path, dev URL or placeholder that visitors shouldn’t see.`,
      });
    }
  }

  // Duplicates: identical titles first, then distinct titles that collide on the public URL.
  const byTitle = new Map<string, Project[]>();
  const bySlug = new Map<string, Project[]>();
  for (const p of visible) {
    const t = p.title?.trim().toLowerCase();
    if (t) byTitle.set(t, [...(byTitle.get(t) ?? []), p]);
    const s = projectSlug(p.title ?? "");
    if (s) bySlug.set(s, [...(bySlug.get(s) ?? []), p]);
  }
  const reported = new Set<string>();
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    const [first] = group;
    group.forEach((p) => reported.add(p.id));
    issues.push({
      id: `project-duplicate-title:${first.id}`, severity: "warning",
      target: { tab: "projects", itemId: group[1].id },
      title: `${group.length} projects are titled “${first.title.trim()}”`,
      detail: "Rename or hide the duplicate — both would share one project page.",
    });
  }
  for (const [slug, group] of bySlug) {
    const fresh = group.filter((p) => !reported.has(p.id));
    if (group.length < 2 || fresh.length === 0) continue;
    issues.push({
      id: `project-duplicate-slug:${group[0].id}`, severity: "warning",
      target: { tab: "projects", itemId: group[1].id },
      title: `${group.length} projects share the URL /projects/${slug}/`,
      detail: `${group.map((p) => `“${p.title.trim()}”`).join(" and ")} — only one page can be built. Change the name before “ — ”.`,
    });
  }
  return issues;
}

// ── Links ───────────────────────────────────────────────────────────────────

export function checkLinks(links: PortfolioLink[]): HealthIssue[] {
  const issues: HealthIssue[] = [];
  for (const l of links) {
    if (!l.active) continue;
    const name = label(l.label, "Untitled link");
    const target = { tab: "links" as const, itemId: l.id };
    const raw = l.url?.trim() ?? "";
    if (!raw) {
      issues.push({ id: `link-empty-url:${l.id}`, severity: "warning", target, title: `Link “${name}” has no URL`, detail: "It is active but points nowhere. Add the URL or deactivate it." });
      continue;
    }
    let url: URL | null = null;
    try { url = new URL(raw); } catch { /* reported below */ }
    if (!url || !/^(https?|mailto|tel):$/.test(url.protocol) || (url.protocol.startsWith("http") && !url.hostname.includes("."))) {
      issues.push({ id: `link-invalid-url:${l.id}`, severity: "warning", target, title: `Link “${name}” has an invalid URL`, detail: `“${raw.slice(0, 60)}” is not a full web address.` });
    } else if (url.protocol === "http:") {
      issues.push({ id: `link-not-https:${l.id}`, severity: "info", target, title: `Link “${name}” is not HTTPS`, detail: "Browsers warn on plain http. Switch to https:// if the site supports it." });
    }
  }
  return issues;
}

// ── Blog ────────────────────────────────────────────────────────────────────

export function checkBlog(posts: Post[], showBlog: boolean, now = Date.now()): HealthIssue[] {
  const issues: HealthIssue[] = [];
  const published = posts.filter((p) => p.published);
  if (showBlog && published.length === 0) {
    issues.push({
      id: "blog-enabled-empty", severity: "warning", target: { tab: "blog" },
      title: "The Blog is on but has no published post",
      detail: "Visitors get an empty page. Publish a post or turn the Blog off in Settings.",
    });
  }
  for (const p of posts) {
    const name = label(p.title, "Untitled post");
    const target = { tab: "blog" as const, itemId: p.id };
    if (!p.published) {
      const touched = p.updatedAt || p.createdAt || 0;
      const days = Math.floor((now - touched) / DAY);
      if (touched && days > STALE_DRAFT_DAYS) {
        issues.push({ id: `blog-stale-draft:${p.id}`, severity: "info", target, title: `Draft “${name}” untouched for ${days} days`, detail: "Finish and publish it, or delete it." });
      }
    } else if (!p.excerpt?.trim()) {
      issues.push({ id: `blog-no-excerpt:${p.id}`, severity: "info", target, title: `“${name}” has no excerpt`, detail: "The blog list and link previews show nothing under the title." });
    }
  }
  return issues;
}

// ── Settings ────────────────────────────────────────────────────────────────

const zeroish = (v: string | number | undefined) => {
  if (typeof v === "number") return !Number.isFinite(v) || v <= 0;
  const s = (v ?? "").trim();
  return s !== "" && /^0+(?:[.,]0+)?\s*[%+kKmM]?\+?$/.test(s);
};

export function checkSettings(settings: SiteSettings): HealthIssue[] {
  const issues: HealthIssue[] = [];
  const target = { tab: "settings" as const };
  const { personalInfo: info, features, heroStats: stats } = settings;

  if (features.showAvailabilityBanner && !info.email?.trim() && !info.phone?.trim() && !features.showContactForm) {
    issues.push({
      id: "settings-availability-no-contact", severity: "warning", target,
      title: "Availability badge is on but there is no way to reach you",
      detail: "No email, no phone and the contact form is off. Add one, or hide the badge.",
    });
  }
  const zero = [
    zeroish(Number(stats.yearsExperience)) && "years of experience",
    zeroish(Number(stats.projectsCompleted)) && "projects completed",
    zeroish(stats.usersServed) && "users served",
    zeroish(stats.clientSatisfaction) && "client satisfaction",
  ].filter(Boolean);
  if (zero.length > 0) {
    issues.push({
      id: "settings-hero-stats-zero", severity: "warning", target,
      title: "Hero stats show zero",
      detail: `${zero.join(", ")} — the hero would show “0”. Fill them in (empty optional stats are hidden).`,
    });
  }
  return issues;
}

// ── All together ────────────────────────────────────────────────────────────

export interface ContentHealthInput {
  projects: Project[];
  upcoming: UpcomingProject[];
  links: PortfolioLink[];
  posts: Post[];
  settings: SiteSettings;
}

/** Every issue, warnings first, then in check order. */
export function checkContentHealth(input: ContentHealthInput, now = Date.now()): HealthIssue[] {
  const all = [
    ...checkRoadmap(input.upcoming, now),
    ...checkProjects(input.projects),
    ...checkLinks(input.links),
    ...checkBlog(input.posts, input.settings.features.showBlog, now),
    ...checkSettings(input.settings),
  ];
  return [...all.filter((i) => i.severity === "warning"), ...all.filter((i) => i.severity === "info")];
}
