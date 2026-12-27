import { describe, expect, it } from "vitest";
import { adjacentProjects, linkedInShareUrl, orderProjects, relatedProjects, sharedTechnologies } from "@/lib/project-nav";

const p = (id: string, over: Partial<{ title: string; category: string; technologies: string[]; tags: string[]; priority: number }> = {}) => ({
  id,
  title: over.title ?? `Project ${id.toUpperCase()} — tagline`,
  category: over.category ?? "Web",
  technologies: over.technologies ?? [],
  tags: over.tags ?? [],
  priority: over.priority ?? 50,
});

describe("orderProjects", () => {
  it("sorts by priority, highest first, keeping ties in input order and not mutating", () => {
    const input = [p("a", { priority: 10 }), p("b", { priority: 90 }), p("c", { priority: 10 })];
    expect(orderProjects(input).map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(input.map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});

describe("adjacentProjects", () => {
  const list = [p("a"), p("b"), p("c"), p("d")];

  it("finds the project by slug and its neighbours", () => {
    const r = adjacentProjects(list, "project-b");
    expect(r.project?.id).toBe("b");
    expect(r.prev?.id).toBe("a");
    expect(r.next?.id).toBe("c");
  });

  it("wraps around at both ends", () => {
    expect(adjacentProjects(list, "project-a").prev?.id).toBe("d");
    expect(adjacentProjects(list, "project-d").next?.id).toBe("a");
  });

  it("shows the other of two projects once, as next", () => {
    const r = adjacentProjects([p("a"), p("b")], "project-a");
    expect(r.next?.id).toBe("b");
    expect(r.prev).toBeUndefined();
  });

  it("has no neighbours for a single project and nothing for an unknown slug", () => {
    expect(adjacentProjects([p("a")], "project-a")).toEqual({ project: expect.objectContaining({ id: "a" }) });
    expect(adjacentProjects(list, "nope")).toEqual({});
  });
});

describe("relatedProjects", () => {
  const me = p("me", { category: "E-commerce", technologies: ["React", "Firebase", "Node.js"], tags: ["pim"] });

  it("ranks shared technologies and the same category, and never returns the project itself", () => {
    const all = [
      me,
      p("cat-only", { category: "E-commerce" }),
      p("two-tech", { category: "Tools", technologies: ["react", "FIREBASE"] }),
      p("cat-and-tech", { category: "e-commerce", technologies: ["Node.js"] }),
      p("nothing", { category: "Games", technologies: ["Unity"] }),
    ];
    // Scores: cat-and-tech 3, cat-only 2, two-tech 2 (equal priority → input order).
    expect(relatedProjects(me, all).map((x) => x.id)).toEqual(["cat-and-tech", "cat-only", "two-tech"]);
  });

  it("breaks ties by priority, counts tags as half, limits the count and drops unrelated ones", () => {
    const all = [
      p("low", { category: "E-commerce", priority: 10 }),
      p("high", { category: "E-commerce", priority: 90 }),
      p("tag", { category: "Other", tags: ["PIM"] }),
      p("none", { category: "Other" }),
    ];
    expect(relatedProjects(me, all).map((x) => x.id)).toEqual(["high", "low", "tag"]);
    expect(relatedProjects(me, all, 2).map((x) => x.id)).toEqual(["high", "low"]);
    expect(relatedProjects(me, [p("none", { category: "Other" })])).toEqual([]);
  });

  it("lists shared technologies in the project's own spelling and order", () => {
    expect(sharedTechnologies(me, p("x", { technologies: ["node.js", "react"] }))).toEqual(["React", "Node.js"]);
  });
});

describe("linkedInShareUrl", () => {
  it("encodes the page URL into LinkedIn's share endpoint", () => {
    expect(linkedInShareUrl("https://mounir1.github.io/projects/quickkeep/")).toBe(
      "https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fmounir1.github.io%2Fprojects%2Fquickkeep%2F",
    );
  });
});
