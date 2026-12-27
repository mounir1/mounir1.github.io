import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { normalizeProject, type Project } from "@/hooks/useProjects";

const state = vi.hoisted(() => ({ projects: [] as Project[], loading: false }));
vi.mock("@/hooks/useProjects", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useProjects")>();
  return { ...actual, useProjects: () => ({ projects: state.projects, featured: [], others: [], loading: state.loading, error: null }) };
});
const painted = vi.hoisted(() => vi.fn());
vi.mock("@/lib/app-painted", () => ({ markAppPainted: painted }));

import ProjectsIndex from "@/pages/ProjectsIndex";
import { PROJECTS_INDEX_META } from "@/lib/projects-index-meta";

const p = (title: string, over: Record<string, unknown> = {}): Project =>
  normalizeProject(title, { title, description: `${title} description`, category: "Web Application", ...over });

function Where() {
  const { pathname, search } = useLocation();
  return <div data-testid="where">{pathname + search}</div>;
}
const where = () => screen.getByTestId("where").textContent;

const open = (url = "/projects/") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/projects" element={<><ProjectsIndex /><Where /></>} />
        <Route path="/projects/:slug" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

const titles = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const chip = (label: string) =>
  within(screen.getByRole("group", { name: "Filter by category" }))
    .getAllByRole("button")
    .find((b) => b.firstChild?.textContent === label)!;

beforeEach(() => {
  state.loading = false;
  state.projects = [
    p("Nava PMS — Hotel front-end", { category: "Hospitality Solutions", technologies: ["React"], featured: true, priority: 90, startDate: "2022-01-01" }),
    p("Shop One", { category: "E-commerce", description: "Magento storefront", priority: 80, startDate: "2025-03-01" }),
    p("alpha Tool", { category: "E-commerce", technologies: ["PHP"], priority: 70, startDate: "2024-01-01" }),
  ];
  window.scrollTo = vi.fn();
  painted.mockClear();
  document.title = "";
});

describe("ProjectsIndex page", () => {
  it("has one h1, sets its head and signals the first paint", () => {
    open();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Projects");
    expect(document.title).toBe(PROJECTS_INDEX_META.title);
    expect(painted).toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 3 projects");
  });

  it("links every card to its project page", () => {
    open();
    const link = screen.getByRole("link", { name: "Nava PMS — Hotel front-end" });
    expect(link).toHaveAttribute("href", "/projects/nava-pms/");
    fireEvent.click(link);
    expect(where()).toBe("/projects/nava-pms/");
  });

  it("filters by category and search, keeps both in the URL, and clears them", () => {
    open();
    fireEvent.click(chip("E-commerce"));
    expect(chip("E-commerce")).toHaveAttribute("aria-pressed", "true");
    expect(titles()).toEqual(["Shop One", "alpha Tool"]);
    expect(where()).toBe("/projects/?category=E-commerce");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search projects" }), { target: { value: "php" } });
    expect(titles()).toEqual(["alpha Tool"]);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 3 projects");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search projects" }), { target: { value: "nothing-matches" } });
    expect(screen.getByText("No projects found")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(titles()).toHaveLength(3);
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    expect(where()).toBe("/projects/");
  });

  it("sorts featured first by default, then newest or A–Z", () => {
    open();
    expect(titles()).toEqual(["Nava PMS — Hotel front-end", "Shop One", "alpha Tool"]);
    const sort = within(screen.getByRole("group", { name: "Sort projects" }));
    fireEvent.click(sort.getByRole("button", { name: "Newest" }));
    expect(titles()).toEqual(["Shop One", "alpha Tool", "Nava PMS — Hotel front-end"]);
    fireEvent.click(sort.getByRole("button", { name: "A–Z" }));
    expect(titles()).toEqual(["alpha Tool", "Nava PMS — Hotel front-end", "Shop One"]);
    expect(sort.getByRole("button", { name: "A–Z" })).toHaveAttribute("aria-pressed", "true");
  });

  it("restores filters from a shared link", () => {
    open("/projects/?category=E-commerce&sort=az&q=shop");
    expect(titles()).toEqual(["Shop One"]);
    expect(chip("E-commerce")).toHaveAttribute("aria-pressed", "true");
  });

  it("falls back to All and Featured for unknown values in the URL", () => {
    open("/projects/?category=Nope&sort=random");
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 3 of 3 projects");
  });

  it("shows a busy skeleton while there is nothing to show yet", () => {
    state.projects = [];
    state.loading = true;
    open();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Loading projects");
  });
});
