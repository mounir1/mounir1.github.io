import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollBehavior } from "@/lib/scroll";

const original = window.matchMedia;

afterEach(() => {
  window.matchMedia = original;
});

const mockReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion: reduce"),
    media: query,
  })) as unknown as typeof window.matchMedia;
};

describe("scrollBehavior", () => {
  it("scrolls smoothly by default", () => {
    mockReducedMotion(false);
    expect(scrollBehavior()).toBe("smooth");
  });

  it("jumps when the visitor asked the OS for reduced motion", () => {
    mockReducedMotion(true);
    expect(scrollBehavior()).toBe("auto");
  });

  it("does not throw where matchMedia is missing", () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(scrollBehavior()).toBe("smooth");
  });
});
