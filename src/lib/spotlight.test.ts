import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startSpotlight } from "@/lib/spotlight";

const original = window.matchMedia;
let stop: (() => void) | undefined;

const setPointer = (fine: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({ matches: fine, media: query })) as unknown as typeof window.matchMedia;
};

/** rAF runs synchronously (and reports id 0, so the one-write-per-frame throttle resets). */
beforeEach(() => {
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});

afterEach(() => {
  stop?.();
  stop = undefined;
  window.matchMedia = original;
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

function card() {
  document.body.innerHTML = `<div class="spotlight" id="card"><span id="inner">x</span></div><p id="plain">y</p>`;
  const el = document.getElementById("card")!;
  el.getBoundingClientRect = () => ({ left: 100, top: 50 }) as DOMRect;
  return el;
}

const move = (target: Element, clientX: number, clientY: number) => {
  const e = new MouseEvent("pointermove", { bubbles: true, clientX, clientY });
  target.dispatchEvent(e);
};

describe("startSpotlight", () => {
  it("writes the pointer position relative to the nearest .spotlight element", () => {
    setPointer(true);
    const el = card();
    stop = startSpotlight();
    move(document.getElementById("inner")!, 130, 80);
    expect(el.style.getPropertyValue("--mx")).toBe("30px");
    expect(el.style.getPropertyValue("--my")).toBe("30px");
  });

  it("ignores movement outside any .spotlight element", () => {
    setPointer(true);
    const el = card();
    stop = startSpotlight();
    move(document.getElementById("plain")!, 130, 80);
    expect(el.style.getPropertyValue("--mx")).toBe("");
  });

  it("does nothing on touch screens or with reduced motion (the media query fails)", () => {
    setPointer(false);
    const el = card();
    stop = startSpotlight();
    move(document.getElementById("inner")!, 130, 80);
    expect(el.style.getPropertyValue("--mx")).toBe("");
  });

  it("starts once: a second call is a no-op until the first is stopped", () => {
    setPointer(true);
    const add = vi.spyOn(document, "addEventListener");
    stop = startSpotlight();
    const second = startSpotlight();
    expect(add.mock.calls.filter(([type]) => type === "pointermove")).toHaveLength(1);
    second();
    stop();
    stop = startSpotlight();
    expect(add.mock.calls.filter(([type]) => type === "pointermove")).toHaveLength(2);
  });

  it("stops listening after cleanup", () => {
    setPointer(true);
    const el = card();
    startSpotlight()();
    move(document.getElementById("inner")!, 130, 80);
    expect(el.style.getPropertyValue("--mx")).toBe("");
  });
});
