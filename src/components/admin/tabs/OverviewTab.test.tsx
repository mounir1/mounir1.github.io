import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/hooks/useProjects", () => ({ useProjects: () => ({ projects: [], loading: false }) }));
vi.mock("@/hooks/useContactMessages", () => ({
  useContactMessages: () => ({ messages: [], unreadCount: 0, pendingAppointments: 0 }),
}));
vi.mock("@/hooks/useTestimonials", () => ({ useTestimonials: () => ({ testimonials: [], featured: [] }) }));
vi.mock("@/lib/admin-events", () => ({
  EVENT_GROUP_LABELS: {}, eventGroup: () => "content", useAdminEvents: () => ({ events: [], available: true }),
}));
vi.mock("@/hooks/useUpcoming", () => ({
  useUpcoming: () => ({
    loading: false,
    upcoming: [{ id: "u7", title: "Old plan", description: "", status: "planned", targetDate: "2020-Q1", technologies: [], publicVisible: true, priority: 1, createdAt: 0, updatedAt: 0 }],
  }),
}));
vi.mock("@/hooks/useLinks", () => ({ useLinks: () => ({ links: [], loading: false }) }));
vi.mock("@/hooks/usePosts", () => ({ usePosts: () => ({ posts: [], loading: false }) }));
vi.mock("@/hooks/useSettings", async (orig) => {
  const actual = await orig<typeof import("@/hooks/useSettings")>();
  return { useSettings: () => ({ settings: actual.DEFAULT_SETTINGS, loading: false }) };
});

import { OverviewTab } from "@/components/admin/tabs/OverviewTab";

describe("OverviewTab content health", () => {
  it("jumps to the roadmap item behind an issue", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(<OverviewTab onNavigate={onNavigate} />);

    expect(screen.getByText("Content health")).toBeTruthy();
    expect(screen.getByLabelText("1 issue").textContent).toBe("1");
    await user.click(screen.getByRole("button", { name: /Old plan.*Q1 2020 has passed — open in Roadmap/ }));
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith("upcoming", "u7");
  });
});
