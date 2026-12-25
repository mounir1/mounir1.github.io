import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { CountUp } from "@/components/ui/count-up";

let ioCallback: IntersectionObserverCallback | undefined;
let frames: FrameRequestCallback[] = [];
let now = 0;

class FakeIO {
  constructor(cb: IntersectionObserverCallback) {
    ioCallback = cb;
  }
  observe() {}
  disconnect() {}
  unobserve() {}
}

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn((q: string) => ({ matches: reduce && q.includes("reduce"), media: q })) as unknown as typeof window.matchMedia;
};

const original = window.matchMedia;

beforeEach(() => {
  ioCallback = undefined;
  frames = [];
  now = 0;
  vi.stubGlobal("IntersectionObserver", FakeIO);
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  setReducedMotion(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.matchMedia = original;
});

const frame = (t: number) =>
  act(() => {
    now = t;
    const run = frames;
    frames = [];
    run.forEach((cb) => cb(t));
  });

describe("CountUp", () => {
  it("renders the final value from the start (crawlers, no-JS, screen readers)", () => {
    const { container } = render(<CountUp value={42} suffix="+" />);
    const span = container.querySelector("span")!;
    expect(span).toHaveTextContent("42+");
    expect(span).toHaveAttribute("aria-label", "42+");
    expect(span).toHaveClass("tabular-nums");
  });

  it("counts up once when scrolled into view and ends on the exact value", () => {
    const { container } = render(<CountUp value={100} durationMs={1000} />);
    const span = container.querySelector("span")!;
    act(() => ioCallback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    frame(0);
    expect(span.textContent).toBe("0");
    frame(500);
    const mid = Number(span.textContent);
    expect(mid).toBeGreaterThan(50); // ease-out: past halfway at half time
    expect(mid).toBeLessThan(100);
    frame(1000);
    expect(span.textContent).toBe("100");
    expect(frames).toHaveLength(0); // stopped
  });

  it("does not animate with reduced motion", () => {
    setReducedMotion(true);
    render(<CountUp value={10} />);
    expect(ioCallback).toBeUndefined();
  });

  it("does not animate zero or non-finite values", () => {
    render(<CountUp value={0} />);
    render(<CountUp value={Number.NaN} />);
    expect(ioCallback).toBeUndefined();
  });

  // Regression: the hero stats render the default settings first and the
  // Firestore values a moment later. Once the animation had written the text
  // node, React's update went to a detached node and the effect cleanup wrote
  // the OLD value back, so the hero kept showing the default number.
  it("shows a new value that arrives after the count-up finished", () => {
    const { container, rerender } = render(<CountUp value={10} suffix="+" durationMs={100} />);
    const span = container.querySelector("span")!;
    act(() => ioCallback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    frame(0);
    frame(100);
    expect(span.textContent).toBe("10+");
    rerender(<CountUp value={12} suffix="+" durationMs={100} />);
    expect(span.textContent).toBe("12+");
    expect(span).toHaveAttribute("aria-label", "12+");
    // …and every later change too, without replaying the animation.
    rerender(<CountUp value={13} suffix="+" durationMs={100} />);
    expect(span.textContent).toBe("13+");
    expect(frames).toHaveLength(0);
  });

  it("shows a new value that arrives mid-animation", () => {
    const { container, rerender } = render(<CountUp value={50} />);
    const span = container.querySelector("span")!;
    act(() => ioCallback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    frame(0);
    expect(span.textContent).toBe("0");
    rerender(<CountUp value={60} />);
    expect(span.textContent).toBe("60");
  });
});
