import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContentHealthCard } from "@/components/admin/ContentHealthCard";
import type { HealthIssue } from "@/lib/content-health";

const issue = (n: number, over: Partial<HealthIssue> = {}): HealthIssue => ({
  id: `check:${n}`,
  severity: "info",
  title: `Issue ${n}`,
  detail: `Detail ${n}`,
  target: { tab: "projects", itemId: `p${n}` },
  ...over,
});

describe("ContentHealthCard", () => {
  it("shows the all-good state with no badge", () => {
    render(<ContentHealthCard issues={[]} onOpen={vi.fn()} />);
    expect(screen.getByText(/All good/)).toBeTruthy();
    expect(screen.queryByLabelText(/issue/)).toBeNull();
  });

  it("shows a checking state while data loads", () => {
    render(<ContentHealthCard issues={[issue(1)]} loading onOpen={vi.fn()} />);
    expect(screen.getByText(/Checking content/)).toBeTruthy();
    expect(screen.queryByText("Issue 1")).toBeNull();
  });

  it("lists issues with a count and opens the target on click", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const roadmap = issue(2, { severity: "warning", title: "Target passed", target: { tab: "upcoming", itemId: "u1" } });
    render(<ContentHealthCard issues={[roadmap, issue(1)]} onOpen={onOpen} />);

    expect(screen.getByLabelText("2 issues").textContent).toBe("2");
    expect(screen.getByText("1 warning · 1 tip")).toBeTruthy();
    expect(screen.getByText("Detail 1")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Target passed — open in Roadmap" }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(roadmap);
  });

  it("collapses a long list behind Show all", async () => {
    const user = userEvent.setup();
    render(<ContentHealthCard issues={Array.from({ length: 9 }, (_, i) => issue(i))} onOpen={vi.fn()} />);
    expect(screen.queryByText("Issue 8")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show all 9" }));
    expect(screen.getByText("Issue 8")).toBeTruthy();
  });
});
