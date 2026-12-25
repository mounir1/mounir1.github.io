import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { UpcomingProject } from "@/hooks/useUpcoming";

const state = vi.hoisted(() => ({ upcoming: [] as unknown[], loading: false }));
vi.mock("@/hooks/useUpcoming", () => ({ useUpcoming: () => state }));

import { Upcoming } from "@/components/sections/upcoming";

class FakeIO {
  observe() {}
  disconnect() {}
  unobserve() {}
}

const item = (over: Partial<UpcomingProject>): UpcomingProject => ({
  id: over.id ?? Math.random().toString(36).slice(2),
  title: "Thing",
  description: "",
  status: "planned",
  technologies: [],
  category: "Data",
  publicVisible: true,
  priority: 0,
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeIO);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
  state.loading = false;
  state.upcoming = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Upcoming (roadmap section)", () => {
  it("renders nothing once loaded with no visible items", () => {
    state.upcoming = [item({ publicVisible: false })];
    const { container } = render(<Upcoming />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a skeleton, not nothing, while loading", () => {
    state.loading = true;
    render(<Upcoming />);
    expect(document.getElementById("upcoming")).not.toBeNull();
    expect(screen.queryByText(/Subject to change/)).toBeNull();
  });

  it("hides a target that has already passed and shows a future one", () => {
    state.upcoming = [
      item({ id: "old", title: "Old", targetDate: "2025-Q3" }),
      item({ id: "new", title: "New", targetDate: "2027-Q2" }),
    ];
    render(<Upcoming />);
    expect(screen.queryByText(/Q3 2025/)).toBeNull();
    expect(screen.getByText("Target Q2 2027")).toBeInTheDocument();
  });

  it("uses singular and plural labels for ideas", () => {
    state.upcoming = [item({ status: "idea" })];
    const { unmount } = render(<Upcoming />);
    expect(screen.getByText(/^1 Idea \/ R&D$/)).toBeInTheDocument();
    unmount();

    state.upcoming = [item({ status: "idea" }), item({ status: "idea" })];
    render(<Upcoming />);
    expect(screen.getByText(/^2 Ideas \/ R&D$/)).toBeInTheDocument();
  });

  it("counts planned and soon together, and in-development separately", () => {
    state.upcoming = [item({ status: "planned" }), item({ status: "soon" }), item({ status: "in-development" })];
    render(<Upcoming />);
    expect(screen.getByText(/^2 Planned$/)).toBeInTheDocument();
    expect(screen.getByText(/^1 In Development$/)).toBeInTheDocument();
  });

  it("'Roadmap updated' uses the newest updatedAt, not today's month", () => {
    state.upcoming = [
      item({ updatedAt: Date.UTC(2025, 2, 15) }),
      item({ updatedAt: Date.UTC(2026, 5, 15) }),
      item({ updatedAt: Date.UTC(2024, 0, 15) }),
    ];
    render(<Upcoming />);
    expect(screen.getByText(/Roadmap updated June 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/December 2026/)).toBeNull();
  });

  it("drops the 'updated' date entirely when no item has one", () => {
    state.upcoming = [item({ updatedAt: 0 })];
    render(<Upcoming />);
    const note = screen.getByText(/Subject to change/);
    expect(note.textContent).toBe("Subject to change based on priorities");
  });

  it("orders cards by priority and caps tech badges at six with a +N", () => {
    state.upcoming = [
      item({ id: "low", title: "Low", priority: 1 }),
      item({ id: "high", title: "High", priority: 9, technologies: ["a", "b", "c", "d", "e", "f", "g", "h"] }),
    ];
    render(<Upcoming />);
    const titles = screen.getAllByText(/^(Low|High)$/).map((el) => el.textContent);
    expect(titles).toEqual(["High", "Low"]);
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("an unknown status falls back to the idea style instead of crashing", () => {
    state.upcoming = [item({ status: "launched" as UpcomingProject["status"], title: "Odd" })];
    render(<Upcoming />);
    expect(screen.getByText("Odd")).toBeInTheDocument();
    expect(screen.getByText("Idea / R&D")).toBeInTheDocument();
  });
});
