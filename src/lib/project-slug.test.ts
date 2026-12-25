import { describe, expect, it } from "vitest";
import { projectPath, projectSlug } from "@/lib/project-slug";
import { initialProjects } from "@/data/initial-projects";

describe("projectSlug", () => {
  it("uses the short name before an em or en dash", () => {
    expect(projectSlug("Nava PMS — Hospitality Management")).toBe("nava-pms");
    expect(projectSlug("Nava PMS – Hospitality Management")).toBe("nava-pms");
  });

  it("keeps a hyphenated name whole (only a spaced dash splits)", () => {
    expect(projectSlug("Point-of-Sale Suite")).toBe("point-of-sale-suite");
  });

  it("strips accents, spells out & and collapses punctuation", () => {
    expect(projectSlug("Café & Résidence  (v2)!")).toBe("cafe-and-residence-v2");
  });

  it("caps the length at 60 characters", () => {
    expect(projectSlug("a".repeat(100))).toHaveLength(60);
  });

  it("builds the page path with a trailing slash (static pages are folders)", () => {
    expect(projectPath("Nava PMS — x")).toBe("/projects/nava-pms/");
  });
});

// The project page finds its project by slug and the build writes one static
// page per slug: two projects sharing a slug means the second one has no
// reachable page, and an empty slug means a page at /projects//.
describe("seed project slugs", () => {
  const visible = initialProjects.filter((p) => !p.disabled);

  it("are never empty", () => {
    const empty = visible.filter((p) => projectSlug(p.title) === "").map((p) => p.title);
    expect(empty).toEqual([]);
  });

  it("are unique", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const p of visible) {
      const slug = projectSlug(p.title);
      const other = seen.get(slug);
      if (other) clashes.push(`${slug}: "${other}" / "${p.title}"`);
      else seen.set(slug, p.title);
    }
    expect(clashes).toEqual([]);
  });
});
