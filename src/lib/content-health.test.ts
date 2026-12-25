import { describe, it, expect } from "vitest";
import {
  checkBlog, checkContentHealth, checkLinks, checkProjects, checkRoadmap, checkSettings,
  findInternalText, type HealthIssue,
} from "@/lib/content-health";
import { DEFAULT_PROJECT, type Project } from "@/hooks/useProjects";
import { DEFAULT_SETTINGS, type SiteSettings } from "@/hooks/useSettings";
import type { UpcomingProject } from "@/hooks/useUpcoming";
import type { PortfolioLink } from "@/hooks/useLinks";
import type { Post } from "@/lib/blog";

const NOW = Date.UTC(2026, 11, 25, 12);
const DAY = 86_400_000;
const LONG = "A production platform that does a real job for real users, described in enough words to pass.";

const project = (over: Partial<Project> = {}): Project => ({
  ...DEFAULT_PROJECT,
  id: "p1",
  title: "Nava PMS — Hospitality suite",
  description: LONG,
  longDescription: "Long story.",
  category: "Web Application",
  image: "/project-nava.webp",
  liveUrl: "https://nava.example.com",
  status: "completed",
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

const upcoming = (over: Partial<UpcomingProject> = {}): UpcomingProject => ({
  id: "u1", title: "Next thing", description: "Coming soon.", status: "planned",
  targetDate: "2027-Q2", technologies: [], publicVisible: true, priority: 1, createdAt: 0, updatedAt: 0,
  ...over,
});

const link = (over: Partial<PortfolioLink> = {}): PortfolioLink => ({
  id: "l1", label: "Site", url: "https://example.com", category: "Other", description: "",
  active: true, priority: 1, openInNewTab: true, createdAt: 0, updatedAt: 0,
  ...over,
});

const post = (over: Partial<Post> = {}): Post => ({
  id: "b1", title: "Hello", slug: "hello", excerpt: "Short intro.", content: "Body", tags: [],
  published: true, publishedAt: NOW - DAY, createdAt: NOW - DAY, updatedAt: NOW - DAY,
  ...over,
});

const settings = (patch: (s: SiteSettings) => void = () => {}): SiteSettings => {
  const s = structuredClone(DEFAULT_SETTINGS);
  patch(s);
  return s;
};

const ids = (issues: HealthIssue[]) => issues.map((i) => i.id);

describe("findInternalText", () => {
  it.each([
    ["Built from C:\\projects\\Mab Project\\nava", "C:\\projects\\Mab"],
    ["see /home/mounir/src/app", "/home/mounir/src/app"],
    ["path: /Users/me/code", "/Users/me/code"],
    ["Tracked in TODO.md for now", "TODO.md"],
    ["runs on http://localhost:5173", "localhost:5173"],
    ["api at 127.0.0.1:8080", "127.0.0.1:8080"],
    ["seed_projects entry", "seed_projects"],
    ["Lorem ipsum dolor", "Lorem"],
    ["Launch date TBD", "TBD"],
    ["file:///C:/tmp/x.png", "file:///C:/tmp/x.png"],
  ])("flags %j", (text, found) => {
    expect(findInternalText(text)).toBe(found);
  });

  it.each([
    "https://github.com/mounir1/app",
    "/project-nava.webp",
    "Served 10K users across 3 hotels",
    "https://example.com/var/assets/logo.png",
    "",
  ])("passes %j", (text) => {
    expect(findInternalText(text)).toBeNull();
  });
});

describe("checkRoadmap", () => {
  it("flags a past target with the readable period", () => {
    const [issue] = checkRoadmap([upcoming({ targetDate: "2025-Q3" })], NOW);
    expect(issue).toMatchObject({
      id: "roadmap-target-past:u1", severity: "warning", target: { tab: "upcoming", itemId: "u1" },
    });
    expect(issue.title).toContain("Q3 2025");
  });

  it("flags an unreadable target", () => {
    expect(ids(checkRoadmap([upcoming({ targetDate: "next summer" })], NOW))).toEqual(["roadmap-target-unreadable:u1"]);
  });

  it("accepts future and empty targets", () => {
    expect(checkRoadmap([upcoming(), upcoming({ id: "u2", targetDate: "" }), upcoming({ id: "u3", targetDate: undefined })], NOW)).toEqual([]);
  });

  it("treats the current period as not past", () => {
    expect(checkRoadmap([upcoming({ targetDate: "2026-12" }), upcoming({ id: "u2", targetDate: "2026" })], NOW)).toEqual([]);
  });

  it("flags internal text in a roadmap description", () => {
    expect(ids(checkRoadmap([upcoming({ description: "Notes in TODO.md" })], NOW))).toEqual(["roadmap-internal-text:u1"]);
  });
});

describe("checkProjects", () => {
  it("passes a complete project", () => {
    expect(checkProjects([project()])).toEqual([]);
  });

  it("flags a project with neither image nor logo, but not one with a logo", () => {
    expect(ids(checkProjects([project({ image: "", logo: "" })]))).toEqual(["project-no-visual:p1"]);
    expect(checkProjects([project({ image: "", logo: "/logo.svg" })])).toEqual([]);
  });

  it("flags a short description and a missing long description as info", () => {
    const issues = checkProjects([project({ description: "Too short.", longDescription: " " })]);
    expect(ids(issues)).toEqual(["project-short-description:p1", "project-no-long-description:p1"]);
    expect(issues.every((i) => i.severity === "info")).toBe(true);
    expect(issues[0].detail).toContain("10 characters");
  });

  it("flags a live or completed project with no link", () => {
    for (const status of ["completed", "active"] as const) {
      expect(ids(checkProjects([project({ status, liveUrl: "", githubUrl: "", demoUrl: "" })]))).toEqual(["project-no-link:p1"]);
    }
    expect(checkProjects([project({ liveUrl: "", githubUrl: "https://github.com/x/y" })])).toEqual([]);
    expect(checkProjects([project({ status: "in-progress", liveUrl: "" })])).toEqual([]);
  });

  it("flags internal text anywhere in the project, naming what it found", () => {
    const [issue] = checkProjects([project({ longDescription: "Source at C:\\projects\\nava" })]);
    expect(issue.id).toBe("project-internal-text:p1");
    expect(issue.detail).toContain("C:\\projects\\nava");
    expect(ids(checkProjects([project({ achievements: ["Lorem ipsum"] })]))).toEqual(["project-internal-text:p1"]);
    expect(ids(checkProjects([project({ liveUrl: "http://localhost:3000" })]))).toEqual(["project-internal-text:p1"]);
  });

  it("flags duplicate titles once, case-insensitively", () => {
    const issues = checkProjects([project(), project({ id: "p2", title: "nava pms — hospitality suite " })]);
    expect(ids(issues)).toEqual(["project-duplicate-title:p1"]);
    expect(issues[0].target).toEqual({ tab: "projects", itemId: "p2" });
  });

  it("flags distinct titles that collide on the public URL", () => {
    const issues = checkProjects([project(), project({ id: "p2", title: "Nava PMS — Mobile app" })]);
    expect(ids(issues)).toEqual(["project-duplicate-slug:p1"]);
    expect(issues[0].title).toContain("/projects/nava-pms/");
  });

  it("ignores hidden projects", () => {
    expect(checkProjects([project(), project({ id: "p2", disabled: true, image: "", description: "x" })])).toEqual([]);
  });
});

describe("checkLinks", () => {
  it("passes https, mailto and inactive links", () => {
    expect(checkLinks([
      link(), link({ id: "l2", url: "mailto:me@example.com" }), link({ id: "l3", url: "", active: false }),
    ])).toEqual([]);
  });

  it("flags an empty URL", () => {
    expect(ids(checkLinks([link({ url: "  " })]))).toEqual(["link-empty-url:l1"]);
  });

  it.each(["example.com", "javascript:alert(1)", "https://intranet", "ht!tp://x"])("flags invalid %j", (url) => {
    expect(ids(checkLinks([link({ url })]))).toEqual(["link-invalid-url:l1"]);
  });

  it("flags plain http as info", () => {
    const [issue] = checkLinks([link({ url: "http://example.com" })]);
    expect(issue).toMatchObject({ id: "link-not-https:l1", severity: "info", target: { tab: "links", itemId: "l1" } });
  });
});

describe("checkBlog", () => {
  it("flags the Blog switch on with nothing published", () => {
    expect(ids(checkBlog([post({ published: false })], true, NOW))).toEqual(["blog-enabled-empty"]);
    expect(ids(checkBlog([], true, NOW))).toEqual(["blog-enabled-empty"]);
    expect(checkBlog([], false, NOW)).toEqual([]);
    expect(checkBlog([post()], true, NOW)).toEqual([]);
  });

  it("flags drafts untouched for more than 30 days", () => {
    const old = post({ id: "d1", published: false, createdAt: NOW - 90 * DAY, updatedAt: NOW - 45 * DAY });
    const fresh = post({ id: "d2", published: false, createdAt: NOW - 90 * DAY, updatedAt: NOW - 10 * DAY });
    const issues = checkBlog([old, fresh], false, NOW);
    expect(ids(issues)).toEqual(["blog-stale-draft:d1"]);
    expect(issues[0].title).toContain("45 days");
  });

  it("flags a published post with no excerpt", () => {
    expect(ids(checkBlog([post({ excerpt: "" })], true, NOW))).toEqual(["blog-no-excerpt:b1"]);
    expect(checkBlog([post({ published: false, excerpt: "" })], false, NOW)).toEqual([]);
  });
});

describe("checkSettings", () => {
  it("passes the defaults", () => {
    expect(checkSettings(settings())).toEqual([]);
  });

  it("flags the availability badge with no contact method", () => {
    const s = settings((s) => { s.personalInfo.email = ""; s.personalInfo.phone = ""; s.features.showContactForm = false; });
    expect(ids(checkSettings(s))).toEqual(["settings-availability-no-contact"]);
    s.features.showAvailabilityBanner = false;
    expect(checkSettings(s)).toEqual([]);
  });

  it("does not flag when any one contact method remains", () => {
    expect(checkSettings(settings((s) => { s.personalInfo.email = ""; s.personalInfo.phone = ""; }))).toEqual([]);
  });

  it("flags zero hero stats but not empty optional ones", () => {
    const issues = checkSettings(settings((s) => { s.heroStats.yearsExperience = 0; s.heroStats.clientSatisfaction = "0%"; }));
    expect(ids(issues)).toEqual(["settings-hero-stats-zero"]);
    expect(issues[0].detail).toContain("years of experience, client satisfaction");
    expect(checkSettings(settings((s) => { s.heroStats.usersServed = ""; }))).toEqual([]);
    expect(ids(checkSettings(settings((s) => { s.heroStats.projectsCompleted = Number.NaN; })))).toEqual(["settings-hero-stats-zero"]);
  });
});

describe("checkContentHealth", () => {
  it("returns warnings before info and every id is unique", () => {
    const issues = checkContentHealth({
      projects: [project({ description: "short" }), project({ id: "p2", title: "Other — x", image: "", logo: "" })],
      upcoming: [upcoming({ targetDate: "2024" })],
      links: [link({ url: "http://example.com" })],
      posts: [],
      settings: settings((s) => { s.features.showBlog = true; }),
    }, NOW);
    const sev = issues.map((i) => i.severity);
    expect(sev.indexOf("info")).toBeGreaterThan(sev.lastIndexOf("warning"));
    expect(new Set(ids(issues)).size).toBe(issues.length);
    expect(ids(issues)).toEqual([
      "roadmap-target-past:u1", "project-no-visual:p2", "blog-enabled-empty",
      "project-short-description:p1", "link-not-https:l1",
    ]);
  });

  it("is empty for clean content", () => {
    expect(checkContentHealth({ projects: [project()], upcoming: [upcoming()], links: [link()], posts: [post()], settings: settings() }, NOW)).toEqual([]);
  });
});
