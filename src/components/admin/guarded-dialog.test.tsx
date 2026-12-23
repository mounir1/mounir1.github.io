import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { GuardedDialogContent } from "@/components/admin/guarded-dialog";
import { hasUnsavedChanges } from "@/components/admin/dirty-guard";

function Harness() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <GuardedDialogContent aria-describedby={undefined}>
        <DialogTitle>Edit</DialogTitle>
        <input aria-label="Title" />
      </GuardedDialogContent>
    </Dialog>
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("GuardedDialogContent", () => {
  it("closes on Escape when nothing changed", async () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByLabelText("Title"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByLabelText("Title")).toBeNull());
  });

  it("keeps edits when the discard prompt is declined, closes when accepted", async () => {
    // No ConfirmHost mounted → confirmAction falls back to window.confirm.
    const confirmMock = vi.fn(() => false);
    vi.stubGlobal("confirm", confirmMock);
    render(<Harness />);
    const input = screen.getByLabelText("Title");
    fireEvent.input(input, { target: { value: "x" } });
    expect(hasUnsavedChanges()).toBe(true);

    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Title")).toBeTruthy();

    confirmMock.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByLabelText("Title")).toBeNull());
    expect(hasUnsavedChanges()).toBe(false);
  });
});
