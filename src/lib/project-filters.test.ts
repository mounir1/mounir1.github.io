import { describe, expect, it } from "vitest";
import {
  ALL_CATEGORIES,
  categoryCounts,
  categoryFilters,
  filterProjects,
  isProjectSort,
  matchesProjectFilter,
  sortProjects,
} from "@/lib/project-filters";

const p = (title: string, over: Record<string, unknown> = {}) => ({
  title,
  description: "",
  category: "Web Application",
  technologies: [] as string[],
  ...over,
});

describe("categoryFilters / categoryCounts", () => {
  it("lists All plus only categories in use, sorted, including ones outside the canonical list", () => {
    const list = [p("a", { category: "E-commerce" }), p("b", { category: "Robotics" }), p("c", { category: "E-commerce" }), p("d", { category: "" })];
    expect(categoryFilters(list)).toEqual([ALL_CATEGORIES, "E-commerce", "Robotics"]);
    expect(categoryCounts(list).get("E-commerce")).toBe(2);
    expect(categoryCounts(list).get("Robotics")).toBe(1);
  });

  it("is just All for an empty list", () => {
    expect(categoryFilters([])).toEqual([ALL_CATEGORIES]);
  });
});

describe("matchesProjectFilter / filterProjects", () => {
  const list = [
    p("Nava PMS", { category: "Hospitality Solutions", technologies: ["React", "Node.js"] }),
    p("Shop One", { category: "E-commerce", description: "Magento storefront" }),
    p("Shop Two", { category: "E-commerce", technologies: ["PHP"] }),
  ];

  it("matches title, description and technologies case-insensitively", () => {
    expect(filterProjects(list, ALL_CATEGORIES, "MAGENTO").map((x) => x.title)).toEqual(["Shop One"]);
    expect(filterProjects(list, ALL_CATEGORIES, "node").map((x) => x.title)).toEqual(["Nava PMS"]);
    expect(filterProjects(list, ALL_CATEGORIES, "shop").map((x) => x.title)).toEqual(["Shop One", "Shop Two"]);
  });

  it("ignores surrounding spaces and treats a blank search as no search", () => {
    expect(filterProjects(list, ALL_CATEGORIES, "  php ").map((x) => x.title)).toEqual(["Shop Two"]);
    expect(filterProjects(list, ALL_CATEGORIES, "   ")).toHaveLength(3);
  });

  it("combines category and search", () => {
    expect(filterProjects(list, "E-commerce", "").map((x) => x.title)).toEqual(["Shop One", "Shop Two"]);
    expect(filterProjects(list, "Hospitality Solutions", "magento")).toEqual([]);
  });

  it("does not throw when technologies is missing", () => {
    expect(matchesProjectFilter({ title: "X", description: "", category: "Other" }, ALL_CATEGORIES, "go")).toBe(false);
  });
});

describe("sortProjects", () => {
  const list = [
    p("beta", { featured: false, priority: 90, startDate: "2024-06-01" }),
    p("Alpha", { featured: true, priority: 10, startDate: "2022-01-01" }),
    p("gamma", { featured: true, priority: 50, startDate: "" , createdAt: Date.UTC(2026, 8, 1) }),
    p("delta", { featured: false, priority: 90 }),
  ];
  const titles = (xs: { title: string }[]) => xs.map((x) => x.title);

  it("featured: featured first, then priority, then title", () => {
    expect(titles(sortProjects(list, "featured"))).toEqual(["gamma", "Alpha", "beta", "delta"]);
  });

  it("newest: start date, else when it was added; undated last", () => {
    expect(titles(sortProjects(list, "newest"))).toEqual(["gamma", "beta", "Alpha", "delta"]);
  });

  it("A–Z ignores case", () => {
    expect(titles(sortProjects(list, "az"))).toEqual(["Alpha", "beta", "delta", "gamma"]);
  });

  it("returns a copy and leaves the input order alone", () => {
    const before = titles(list);
    sortProjects(list, "az");
    expect(titles(list)).toEqual(before);
  });

  it("recognises only known sort names", () => {
    expect(isProjectSort("newest")).toBe(true);
    expect(isProjectSort("random")).toBe(false);
    expect(isProjectSort(null)).toBe(false);
  });
});
