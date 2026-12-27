import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Project } from "@/hooks/useProjects";

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: false, hasRequiredConfig: false }));
vi.mock("@/components/command-palette/command-palette", () => ({ CommandPalette: () => null }));
const state = vi.hoisted(() => ({ projects: [] as Project[], loading: false }));
vi.mock("@/hooks/useProjects", () => ({ useProjects: () => state }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ toast, useToast: () => ({ toasts: [], toast }) }));

import ProjectPage from "@/pages/ProjectPage";

const project = (id: string, over: Partial<Project> = {}): Project => ({
  id,
  title: `${id} — tagline`,
  description: `About ${id}`,
  category: "Web Application",
  status: "completed",
  achievements: [],
  technologies: [],
  tags: [],
  featured: false,
  disabled: false,
  priority: 50,
  createdAt: 0,
  updatedAt: 0,
  ...over,
} as Project);

const open = (slug: string) =>
  render(
    <MemoryRouter initialEntries={[`/projects/${slug}/`]}>
      <Routes>
        <Route path="/projects/:slug/" element={<ProjectPage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  window.scrollTo = vi.fn();
  toast.mockClear();
  state.loading = false;
  state.projects = [
    project("Alpha", { priority: 90, technologies: ["React", "Firebase"] }),
    project("Beta", { priority: 80, technologies: ["Go"], category: "E-commerce" }),
    project("Gamma", { priority: 70, technologies: ["react"], category: "E-commerce" }),
    project("Delta", { priority: 60, technologies: ["Firebase"] }),
  ];
});


describe("ProjectPage", () => {
  it("has one h1 and the shared header with search, theme and back link", () => {
    open("beta");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Beta — tagline");
    expect(screen.getByRole("link", { name: "All projects" })).toHaveAttribute("href", "/projects/");
    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Search the site/ }).length).toBeGreaterThan(0);
  });

  it("links the previous and next project in priority order, wrapping around", () => {
    open("alpha");
    const nav = screen.getByRole("navigation", { name: "Previous and next project" });
    const [prev, next] = within(nav).getAllByRole("link");
    expect(prev).toHaveTextContent("Previous project");
    expect(prev).toHaveAttribute("href", "/projects/delta/");
    expect(next).toHaveTextContent("Next project");
    expect(next).toHaveAttribute("href", "/projects/beta/");
  });

  it("lists related projects by category and shared technologies, never itself", () => {
    open("alpha");
    const section = screen.getByRole("region", { name: "Related projects" });
    const links = within(section).getAllByRole("link");
    // Delta: same category + Firebase (3); Gamma: React (1). Beta shares nothing.
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/projects/delta/", "/projects/gamma/"]);
    expect(within(links[0]).getByText("Firebase")).toBeInTheDocument();
    expect(section).not.toHaveTextContent("Alpha");
  });

  it("copies the canonical link, says so, and offers a LinkedIn share", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    open("gamma");
    const linkedIn = screen.getByRole("link", { name: /LinkedIn/ });
    expect(linkedIn).toHaveAttribute(
      "href",
      "https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fmounir1.github.io%2Fprojects%2Fgamma%2F",
    );
    expect(linkedIn).toHaveAttribute("target", "_blank");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });
    expect(writeText).toHaveBeenCalledWith("https://mounir1.github.io/projects/gamma/");
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Link copied" }));
    expect(screen.getByRole("status")).toHaveTextContent("Link copied to the clipboard.");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("reports a failed copy instead of failing silently", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) }, configurable: true });
    open("gamma");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
    expect(screen.getByRole("status")).toHaveTextContent("Could not copy the link.");
  });

  it("is the 404 page, with the same header, for an unknown slug", () => {
    open("missing");
    expect(screen.getByRole("heading", { level: 1, name: "This page does not exist" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Book a call" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeInTheDocument();
  });
});
