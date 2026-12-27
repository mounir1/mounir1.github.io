import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { normalizeProject, type Project } from "@/hooks/useProjects";

const state = vi.hoisted(() => ({ projects: [] as Project[], loading: false }));
vi.mock("@/hooks/useProjects", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useProjects")>();
  return {
    ...actual,
    useProjects: () => ({
      projects: state.projects,
      featured: state.projects.filter((p) => p.featured),
      others: state.projects.filter((p) => !p.featured),
      loading: state.loading,
      error: null,
    }),
  };
});

import { Projects } from "@/components/sections/projects";

const p = (id: string, over: Record<string, unknown>): Project =>
  normalizeProject(id, { title: id, description: "", category: "Web Application", featured: true, ...over });

const renderProjects = () =>
  render(
    <MemoryRouter>
      <Projects />
    </MemoryRouter>,
  );

const chips = () => within(screen.getByRole("group", { name: "Filter by category" })).getAllByRole("button");
/** A category chip by its label (the count after it is screen-reader text ", N"). */
const chip = (label: string) => chips().find((c) => c.firstChild?.textContent === label)!;
const search = (q: string) => fireEvent.change(screen.getByRole("textbox", { name: "Search projects" }), { target: { value: q } });
const titles = () =>
  screen
    .queryAllByRole("button")
    .filter((b) => b.closest("h3") || b.className.includes("text-left"))
    .map((b) => b.textContent);

beforeEach(() => {
  state.loading = false;
  state.projects = [
    p("Nava PMS", { category: "Hospitality Solutions", technologies: ["React", "Node.js"] }),
    p("Shop One", { category: "E-commerce", description: "Magento storefront" }),
    p("Shop Two", { category: "E-commerce", technologies: ["PHP"], featured: false }),
    p("Custom Thing", { category: "Robotics", featured: false }),
  ];
});

describe("Projects filters", () => {
  it("offers All plus only the categories in use, sorted, each with its count", () => {
    renderProjects();
    expect(chips().map((c) => c.textContent)).toEqual(["All", "E-commerce, 2", "Hospitality Solutions, 1", "Robotics, 1"]);
    // An unused canonical category (e.g. Machine Learning) gets no chip.
    expect(screen.queryByRole("button", { name: /Machine Learning/ })).toBeNull();
  });

  it("filters by category and reports how many are shown", () => {
    renderProjects();
    fireEvent.click(chip("E-commerce"));
    expect(chip("E-commerce")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 projects");
    expect(titles()).toEqual(expect.arrayContaining(["Shop One", "Shop Two"]));
    expect(titles()).not.toContain("Nava PMS");
  });

  it("searches titles, descriptions and technologies, case-insensitively", () => {
    renderProjects();
    search("magento");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 project");
    expect(titles()).toEqual(["Shop One"]);

    search("NODE");
    expect(titles()).toEqual(["Nava PMS"]);

    search("php");
    expect(titles()).toEqual(["Shop Two"]);
  });

  it("combines search with the category and offers a way out of an empty result", () => {
    renderProjects();
    fireEvent.click(chip("Hospitality Solutions"));
    search("magento");
    expect(screen.getByText("No projects found")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(screen.queryByText("No projects found")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
  });

  // Regression: a doc with no description or a single-string technologies
  // field threw on the first keystroke (`.toLowerCase` / `.some`).
  it("searching never throws on documents with missing or wrong-typed fields", () => {
    state.projects = [
      normalizeProject("raw1", { title: "Raw", featured: true, technologies: "Go" }),
      normalizeProject("raw2", { featured: true, description: 12, technologies: [null, 3] }),
    ];
    renderProjects();
    expect(() => search("go")).not.toThrow();
    expect(titles()).toEqual(["Raw"]);
    search("12");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 project");
  });

  it("links to the full /projects/ page", () => {
    renderProjects();
    expect(screen.getByRole("link", { name: /Browse all 4 projects/ })).toHaveAttribute("href", "/projects/");
  });

  it("shows six featured cards first and moves the rest under More Projects", () => {
    state.projects = Array.from({ length: 8 }, (_, i) => p(`F${i}`, { priority: 100 - i }));
    renderProjects();
    expect(screen.getByRole("heading", { name: "More Projects" })).toBeInTheDocument();
    expect(titles().slice(0, 6)).toEqual(["F0", "F1", "F2", "F3", "F4", "F5"]);
    expect(titles()).toContain("F7");
  });
});
