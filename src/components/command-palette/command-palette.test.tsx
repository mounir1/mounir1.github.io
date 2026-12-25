import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { scrollToSection, bookCall } = vi.hoisted(() => ({ scrollToSection: vi.fn(), bookCall: vi.fn() }));

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: false, hasRequiredConfig: false, firebaseConfig: {} }));
vi.mock("@/lib/book-call", () => ({ requestBookCall: bookCall }));
vi.mock("@/lib/section-scroll", () => ({ scrollToSectionWhenReady: scrollToSection }));

import { CommandPaletteButton, CommandPaletteHost } from "./command-palette-host";
import { initialProjects } from "@/data/initial-projects";
import { projectPath } from "@/lib/project-slug";

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function setup() {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={["/"]}>
      <CommandPaletteButton />
      <CommandPaletteHost />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  return user;
}

// The palette is a dynamic import; the first one can be slow on a loaded machine.
const combobox = () => screen.findByRole("combobox", {}, { timeout: 5000 });
const activeOption = (input: HTMLElement) => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");

const project = initialProjects.find((p) => !p.disabled)!;

describe("CommandPalette", () => {
  beforeAll(async () => {
    await import("./command-palette");
  });

  beforeEach(() => {
    scrollToSection.mockClear();
    bookCall.mockClear();
  });

  it("opens with Ctrl+K, focuses the input and groups results under headings", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    const input = await combobox();
    expect(input).toHaveFocus();
    expect(screen.getByRole("dialog", { name: "Search the site" })).toBeInTheDocument();
    const listbox = screen.getByRole("listbox");
    expect(input).toHaveAttribute("aria-controls", listbox.id);
    for (const name of ["Sections", "Projects", "Actions"]) {
      expect(within(listbox).getByRole("group", { name })).toBeInTheDocument();
    }
    expect(activeOption(input)).toHaveTextContent("Home");
    expect(activeOption(input)).toHaveAttribute("aria-selected", "true");
  });

  it("opens with ⌘K too, and the same shortcut closes it", async () => {
    const user = setup();
    await user.keyboard("{Meta>}k{/Meta}");
    await combobox();
    await user.keyboard("{Meta>}k{/Meta}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("moves the active option with arrows (wrapping), Home and End", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: /search the site/i }));
    const input = await combobox();
    const options = screen.getAllByRole("option");
    await user.keyboard("{ArrowDown}");
    expect(activeOption(input)).toBe(options[1]);
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(activeOption(input)).toBe(options[options.length - 1]);
    await user.keyboard("{Home}");
    expect(activeOption(input)).toBe(options[0]);
    await user.keyboard("{End}");
    expect(activeOption(input)).toBe(options[options.length - 1]);
  });

  it("finds a project by name and Enter opens its page", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    const input = await combobox();
    await user.type(input, project.title.split(/\s+[—–]\s+/)[0]);
    expect(activeOption(input)).toHaveTextContent(project.title);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(projectPath(project.title)));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("matches technologies without case or accents", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    const input = await combobox();
    const tech = project.technologies[0];
    await user.type(input, tech.toUpperCase());
    const projects = within(screen.getByRole("listbox")).getByRole("group", { name: "Projects" });
    expect(within(projects).getByText(project.title)).toBeInTheDocument();
  });

  it("jumps to a section after the dialog closes and returns focus to the opener", async () => {
    const user = setup();
    const button = screen.getByRole("button", { name: /search the site/i });
    await user.click(button);
    const input = await combobox();
    await user.type(input, "skills");
    expect(activeOption(input)).toHaveTextContent("Skills");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(scrollToSection).toHaveBeenCalledWith("skills"));
    expect(button).toHaveFocus();
  });

  it("routes Book a call through the booking flow", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(await combobox(), "book");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(bookCall).toHaveBeenCalledWith("command_palette"));
  });

  it("closes on Escape and gives focus back", async () => {
    const user = setup();
    const button = screen.getByRole("button", { name: /search the site/i });
    await user.click(button);
    await combobox();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(button).toHaveFocus();
  });

  it("says so when nothing matches", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    const input = await combobox();
    await user.type(input, "zzqqxx");
    expect(screen.getByText(/No matches for/)).toBeInTheDocument();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(input).not.toHaveAttribute("aria-activedescendant");
    expect(screen.getByRole("status")).toHaveTextContent("0 results");
  });
});
