import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: false, hasRequiredConfig: false }));

import { Navigation } from "@/components/ui/navigation";

const tops: Record<string, number> = {};

/** Real section elements, each reporting a viewport `top` the test controls. */
function addSection(id: string, top: number) {
  const el = document.createElement("section");
  el.id = id;
  tops[id] = top;
  el.getBoundingClientRect = () => ({ top: tops[id] }) as DOMRect;
  document.body.appendChild(el);
  return el;
}

function setScroll(y: number, pageHeight = 6000) {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true, writable: true });
  Object.defineProperty(document.documentElement, "scrollHeight", { value: pageHeight, configurable: true });
}

/** rAF callbacks queue up and run on flush(), like a real frame, so the throttle resets. */
let frames: FrameRequestCallback[] = [];
const flush = () => {
  const run = frames;
  frames = [];
  run.forEach((cb) => cb(0));
};
const scroll = () =>
  act(() => {
    window.dispatchEvent(new Event("scroll"));
    flush();
  });
const navButton = (name: string) => screen.getAllByRole("button", { name })[0];

beforeEach(() => {
  frames = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  setScroll(0);
  addSection("home", 0);
  addSection("experience", 900);
  addSection("skills", 1800);
  addSection("projects", 2700);
  addSection("contact", 5000);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.querySelectorAll("section").forEach((s) => s.remove());
  for (const k of Object.keys(tops)) delete tops[k];
});

describe("Navigation", () => {
  it("highlights the section whose top has passed 35% of the viewport", () => {
    render(<Navigation />);
    expect(navButton("Home")).toHaveAttribute("aria-current", "location");

    // innerHeight is 768 in jsdom → the line is at 268.8 px.
    setScroll(1000);
    tops.home = -1000;
    tops.experience = 200;
    tops.skills = 800;
    scroll();
    expect(navButton("Experience")).toHaveAttribute("aria-current", "location");
    expect(navButton("Home")).not.toHaveAttribute("aria-current");
  });

  it("looks sections up on every pass, so a section swapped in later still counts", () => {
    render(<Navigation />);
    // DeferredSection replaces its placeholder with a new element of the same id.
    document.getElementById("skills")!.remove();
    addSection("skills", 100);
    tops.experience = -500;
    setScroll(1500);
    scroll();
    expect(navButton("Skills")).toHaveAttribute("aria-current", "location");
  });

  it("marks Contact at the very bottom even when that section is too short to reach the line", () => {
    render(<Navigation />);
    setScroll(6000 - 768);
    tops.projects = -100;
    scroll();
    expect(navButton("Contact")).toHaveAttribute("aria-current", "location");
  });

  it("shows Writing only while a #blog section exists", () => {
    render(<Navigation />);
    expect(screen.queryByRole("button", { name: "Writing" })).toBeNull();

    const blog = addSection("blog", 3000);
    scroll();
    expect(screen.getByRole("button", { name: "Writing" })).toBeInTheDocument();

    blog.remove();
    scroll();
    expect(screen.queryByRole("button", { name: "Writing" })).toBeNull();
  });

  it("reveals back-to-top only after 1.5 screens, and keeps it out of the tab order before", () => {
    render(<Navigation />);
    const top = screen.getByLabelText("Back to top");
    expect(top).toHaveAttribute("aria-hidden", "true");
    expect(top).toHaveAttribute("tabindex", "-1");

    setScroll(1100); // < 768 * 1.5
    scroll();
    expect(top).toHaveAttribute("aria-hidden", "true");

    setScroll(1200);
    scroll();
    expect(top).toHaveAttribute("aria-hidden", "false");
    expect(top).toHaveAttribute("tabindex", "0");
  });

  it("scrolls to the section on click and marks it active straight away", () => {
    render(<Navigation />);
    fireEvent.click(navButton("Projects"));
    expect(navButton("Projects")).toHaveAttribute("aria-current", "location");
    act(() => {
      flush(); // outer frame
      flush(); // inner frame
    });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
  });

  it("opens the mobile menu and closes it with Escape", () => {
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(document.getElementById("mobile-nav")).not.toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.getElementById("mobile-nav")).toBeNull();
  });

  it("stops listening to scroll after unmount", () => {
    const { unmount } = render(<Navigation />);
    const remove = vi.spyOn(window, "removeEventListener");
    unmount();
    expect(remove.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(["scroll", "resize"]));
  });
});
