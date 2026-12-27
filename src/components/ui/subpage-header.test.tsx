import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
// The palette UI chunk is not under test here (and would pull in the data hooks).
vi.mock("@/components/command-palette/command-palette", () => ({ CommandPalette: () => null }));

import { OPEN_PALETTE_EVENT } from "@/lib/command-palette";
import { SubpageHeader } from "@/components/ui/subpage-header";

const renderHeader = (ui: ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe("SubpageHeader", () => {
  it("links home, back, and to the booking form", () => {
    renderHeader(<SubpageHeader back={{ to: "/#projects", label: "All projects" }} />);
    expect(screen.getByRole("link", { name: "Mounir Abderrahmani, home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "All projects" })).toHaveAttribute("href", "/#projects");
    expect(screen.getByRole("link", { name: "Book a call" })).toHaveAttribute("href", "/#book");
  });

  it("uses the given back label and target, and renders no back link without one", () => {
    const { unmount } = renderHeader(<SubpageHeader back={{ to: "/#blog", label: "All posts" }} />);
    expect(screen.getByRole("link", { name: "All posts" })).toHaveAttribute("href", "/#blog");
    unmount();
    renderHeader(<SubpageHeader />);
    const nav = screen.getByRole("navigation", { name: "Page" });
    expect(within(nav).getAllByRole("link")).toHaveLength(1); // Book a call only
  });

  it("offers the theme toggle and quick search, which opens the palette", () => {
    renderHeader(<SubpageHeader />);
    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeInTheDocument();
    const search = screen.getAllByRole("button", { name: /Search the site/ });
    // Compact (below lg) and full (lg up); CSS shows one of them.
    expect(search).toHaveLength(2);
    expect(search[0]).toHaveAttribute("aria-keyshortcuts", "Control+K Meta+K");
    const opened = vi.fn();
    window.addEventListener(OPEN_PALETTE_EVENT, opened);
    fireEvent.click(search[0]);
    window.removeEventListener(OPEN_PALETTE_EVENT, opened);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("keeps Book a call named on phones, where only its icon shows", () => {
    renderHeader(<SubpageHeader />);
    const book = screen.getByRole("link", { name: "Book a call" });
    expect(within(book).getByText("Book a call")).toHaveClass("hidden", "sm:inline");
  });

  it("renders extra content inside the header (e.g. a reading-progress bar)", () => {
    renderHeader(
      <SubpageHeader>
        <div data-testid="progress" />
      </SubpageHeader>,
    );
    expect(screen.getByTestId("progress").closest("header")).not.toBeNull();
  });
});
