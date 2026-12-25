import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: true, hasRequiredConfig: true }));
vi.mock("@/lib/firestore-sdk", async () => ({
  loadFirestore: (await import("@/test/firestore-mock")).firestoreMock.load,
}));

import { firestoreMock as fs } from "@/test/firestore-mock";
import { Experience } from "@/components/sections/experience";
import { Testimonials } from "@/components/sections/testimonials";
import { Skills } from "@/components/sections/skills";
import { Upcoming } from "@/components/sections/upcoming";
import { Projects } from "@/components/sections/projects";

class FakeIO {
  observe() {}
  disconnect() {}
  unobserve() {}
}

const listening = (path: string) => waitFor(() => expect(fs.listeners.has(path)).toBe(true));

/** Simulates a visitor in New York without touching the process time zone. */
function visitorIn(timeZone: string) {
  const real = Date.prototype.toLocaleDateString;
  vi.spyOn(Date.prototype, "toLocaleDateString").mockImplementation(function (this: Date, locales, options) {
    return real.call(this, locales, { timeZone, ...options });
  });
}

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeIO);
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * End to end through the real hooks: Firestore delivers hand-edited documents
 * with missing and wrong-typed fields. Before the read-side normalisers each
 * of these threw during render; the section error boundary then replaced it
 * with "Section temporarily unavailable".
 */
describe("public sections with malformed Firestore documents", () => {
  it("Experience renders a doc without company, with string lists and an unreadable date", async () => {
    render(<Experience />);
    await listening("experiences");
    act(() =>
      fs.emit("experiences", [
        { id: "e1", data: { title: "Lead Dev", technologies: "React", achievements: "Shipped it", startDate: "someday" } },
      ]),
    );
    expect(screen.getByText("Lead Dev")).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText("Shipped it")).toBeInTheDocument();
    expect(screen.queryByText(/Invalid Date/)).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  // Regression: "2025-01-01" parses as UTC midnight, which is 31 Dec 2024 in
  // the Americas, so every role started a month early for those visitors.
  it("Experience shows the stored month for visitors west of Greenwich", async () => {
    visitorIn("America/New_York");
    render(<Experience />);
    await listening("experiences");
    act(() =>
      fs.emit("experiences", [
        { id: "e1", data: { title: "Dev", company: "Acme", startDate: "2025-01-01", endDate: "2025-06", current: false } },
      ]),
    );
    expect(screen.getByText(/Jan 2025/)).toBeInTheDocument();
    expect(screen.getByText(/Jun 2025/)).toBeInTheDocument();
    expect(screen.queryByText(/Dec 2024/)).toBeNull();
    expect(screen.queryByText(/May 2025/)).toBeNull();
  });

  it("Testimonials renders a doc whose author is null (legacy clientName kept)", async () => {
    render(<Testimonials />);
    await listening("testimonials");
    act(() =>
      fs.emit("testimonials", [
        { id: "t1", data: { author: null, clientName: "Grace Hopper", content: "Superb work", rating: "5", source: "direct" } },
        { id: "t2", data: { content: "Anonymous praise" } },
      ]),
    );
    expect(screen.getAllByText(/Superb work/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Grace Hopper").length).toBeGreaterThan(0);
    expect(errors).not.toHaveBeenCalled();
  });

  it("Skills renders a language with a numeric level label and a string level", async () => {
    render(<Skills />);
    await listening("skills");
    act(() =>
      fs.emit("skills", [
        { id: "s1", data: { name: "Kabyle", category: "Languages", languageLevel: 1, level: "90" } },
        { id: "s2", data: { name: "React", category: "Frontend Development", level: "85" } },
      ]),
    );
    expect(screen.getAllByText("Kabyle").length).toBeGreaterThan(0);
    expect(screen.getAllByText("React").length).toBeGreaterThan(0);
    expect(screen.getByText("85%")).toBeInTheDocument();
    expect(errors).not.toHaveBeenCalled();
  });

  it("Upcoming renders a doc with a numeric target, string technologies and an unknown status", async () => {
    render(<Upcoming />);
    await listening("upcoming_projects");
    act(() =>
      fs.emit("upcoming_projects", [
        { id: "u", data: { title: "Next Big Thing", category: "R&D", technologies: "Rust", targetDate: 2099, status: "launched" } },
      ]),
    );
    expect(screen.getByText("Next Big Thing")).toBeInTheDocument();
    expect(screen.getByText("Rust")).toBeInTheDocument();
    expect(screen.getByText("Target 2099")).toBeInTheDocument();
    expect(errors).not.toHaveBeenCalled();
  });

  it("Projects renders docs with a numeric title and no description", async () => {
    render(
      <MemoryRouter>
        <Projects />
      </MemoryRouter>,
    );
    await listening("projects");
    act(() =>
      fs.emit("projects", [
        { id: "p1", data: { title: 2048, featured: true, technologies: "Unity", category: "Other" } },
        { id: "p2", data: { featured: false } },
      ]),
    );
    expect(screen.getByRole("button", { name: "2048" })).toBeInTheDocument();
    expect(screen.getByText("Unity")).toBeInTheDocument();
    expect(errors).not.toHaveBeenCalled();
  });
});
