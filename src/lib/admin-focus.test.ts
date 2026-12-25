import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { clearAdminFocus, requestAdminFocus, takeAdminFocus, useAdminFocus } from "@/lib/admin-focus";

const items = [{ id: "a" }, { id: "b" }];

beforeEach(() => clearAdminFocus());

describe("admin focus hand-off", () => {
  it("is consumed by the matching tab only, once", () => {
    requestAdminFocus("projects", "a");
    expect(takeAdminFocus("links")).toBeNull();
    expect(takeAdminFocus("projects")).toBe("a");
    expect(takeAdminFocus("projects")).toBeNull();
  });

  it("opens the item once its list has loaded", () => {
    requestAdminFocus("projects", "b");
    const open = vi.fn();
    const { rerender } = renderHook(
      ({ list, loading }) => useAdminFocus("projects", list, loading, open),
      { initialProps: { list: [] as { id: string }[], loading: true } },
    );
    rerender({ list: [], loading: false });
    expect(open).not.toHaveBeenCalled();
    rerender({ list: items, loading: false });
    expect(open).toHaveBeenCalledExactlyOnceWith({ id: "b" });
    rerender({ list: [...items], loading: false });
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("drops a request for an item that no longer exists", () => {
    requestAdminFocus("links", "gone");
    const open = vi.fn();
    renderHook(() => useAdminFocus("links", items, false, open));
    expect(open).not.toHaveBeenCalled();
    expect(takeAdminFocus("links")).toBeNull();
  });
});
