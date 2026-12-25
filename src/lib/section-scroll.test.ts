import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scrollToSectionWhenReady } from "./section-scroll";

describe("scrollToSectionWhenReady", () => {
  const scrolled: string[] = [];
  const revealed = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    scrolled.length = 0;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id);
    };
    window.addEventListener("portfolio:reveal-all", revealed);
  });
  afterEach(() => {
    vi.useRealTimers();
    window.removeEventListener("portfolio:reveal-all", revealed);
    document.body.innerHTML = "";
  });

  it("reveals lazy sections and waits for the real section before scrolling", () => {
    document.body.innerHTML = `<div id="skills" aria-hidden="true"></div>`;
    const stop = scrollToSectionWhenReady("skills");
    expect(revealed).toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(scrolled).toEqual([]);

    document.body.innerHTML = `<section id="skills"><h2>Skills</h2></section>`;
    vi.advanceTimersByTime(150);
    expect(scrolled).toEqual(["skills"]);
    stop();
  });

  it("stops when the visitor scrolls first", () => {
    document.body.innerHTML = `<div id="contact"></div>`;
    scrollToSectionWhenReady("contact");
    window.dispatchEvent(new Event("wheel"));
    document.body.innerHTML = `<section id="contact"><h2>Contact</h2></section>`;
    vi.advanceTimersByTime(1000);
    expect(scrolled).toEqual([]);
  });

  it("gives up after five seconds", () => {
    document.body.innerHTML = `<div id="upcoming"></div>`;
    scrollToSectionWhenReady("upcoming");
    vi.advanceTimersByTime(6000);
    document.body.innerHTML = `<section id="upcoming"><h2>Roadmap</h2></section>`;
    vi.advanceTimersByTime(1000);
    expect(scrolled).toEqual([]);
  });
});
