import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("DeferredSection", () => {
  const observed: Element[] = [];
  let trigger: ((hit: boolean) => void) | undefined;

  beforeEach(() => {
    vi.resetModules(); // fresh module-level `revealedAll`
    observed.length = 0;
    class FakeIO {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        trigger = (hit) => cb([{ isIntersecting: hit }]);
      }
      observe(el: Element) { observed.push(el); }
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", FakeIO);
    window.__appPainted = true;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.__appPainted = undefined;
  });

  it("waits for the app:painted signal before observing", async () => {
    window.__appPainted = undefined;
    const { DeferredSection } = await import("./deferred-section");
    render(<DeferredSection id="experience"><p>Body</p></DeferredSection>);
    expect(observed).toHaveLength(0);
    act(() => {
      window.dispatchEvent(new Event("app:painted"));
    });
    expect(observed).toHaveLength(1);
  });

  it("renders an id-carrying placeholder until the section nears the viewport", async () => {
    const { DeferredSection } = await import("./deferred-section");
    const { container } = render(
      <DeferredSection id="projects"><p>Projects body</p></DeferredSection>,
    );
    expect(screen.queryByText("Projects body")).toBeNull();
    expect(container.querySelector("#projects")).not.toBeNull();
    expect(observed).toHaveLength(1);

    act(() => trigger?.(true));
    expect(screen.getByText("Projects body")).toBeTruthy();
  });

  it("revealAllSections mounts every deferred section, and later ones render at once", async () => {
    const { DeferredSection, revealAllSections } = await import("./deferred-section");
    render(
      <>
        <DeferredSection id="a"><p>A body</p></DeferredSection>
        <DeferredSection id="b"><p>B body</p></DeferredSection>
      </>,
    );
    act(() => revealAllSections());
    expect(screen.getByText("A body")).toBeTruthy();
    expect(screen.getByText("B body")).toBeTruthy();

    render(<DeferredSection id="c"><p>C body</p></DeferredSection>);
    expect(screen.getByText("C body")).toBeTruthy();
  });
});
