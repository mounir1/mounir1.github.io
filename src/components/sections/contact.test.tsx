import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { submit } = vi.hoisted(() => ({ submit: vi.fn() }));

vi.mock("@/hooks/useContactMessages", () => ({ submitContactMessage: submit }));
vi.mock("@/hooks/useSettings", () => ({ useSettings: () => ({ settings: undefined }) }));
vi.mock("@/lib/busy-slots", () => ({ useBusySlots: () => [] }));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));

import { Contact } from "./contact";

const submitButton = () => screen.getByRole("button", { name: /send message/i });

function fillValid() {
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Ada Lovelace" } });
  fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: "ada@example.com" } });
  fireEvent.change(screen.getByLabelText(/^message/i), { target: { value: "Hello there" } });
}

describe("Contact form accessibility", () => {
  beforeEach(() => {
    submit.mockReset();
  });

  it("labels every field and marks the required ones", () => {
    render(<Contact />);
    for (const label of [/full name/i, /^email/i, /company/i, /phone/i, /subject/i, /^message/i]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByLabelText(/full name/i)).toBeRequired();
    expect(screen.getByLabelText(/^email/i)).toBeRequired();
    expect(screen.getByLabelText(/^message/i)).toBeRequired();
    expect(screen.getByLabelText(/company/i)).not.toBeRequired();
  });

  it("keeps the submit button enabled, and on submit focuses and describes the first invalid field", () => {
    render(<Contact />);
    expect(submitButton()).toBeEnabled();
    fireEvent.click(submitButton());

    const name = screen.getByLabelText(/full name/i);
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Enter your name.");
    expect(screen.getByLabelText(/^message/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("3 fields need attention:")).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it("clears each error as soon as its field is fixed", () => {
    render(<Contact />);
    fireEvent.click(submitButton());
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Ada" } });
    expect(screen.getByLabelText(/full name/i)).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText("2 fields need attention:")).toBeInTheDocument();
  });

  it("explains a malformed email", () => {
    render(<Contact />);
    fillValid();
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: "ada@" } });
    fireEvent.click(submitButton());
    expect(screen.getByLabelText(/^email/i)).toHaveFocus();
    expect(screen.getByLabelText(/^email/i)).toHaveAccessibleDescription(/name@example\.com/);
  });

  it("announces success and moves focus to the confirmation heading", async () => {
    submit.mockResolvedValue("id-1");
    render(<Contact />);
    fillValid();
    fireEvent.click(submitButton());
    const heading = await screen.findByRole("heading", { name: "Message Sent" });
    expect(heading).toHaveFocus();
    expect(heading.closest('[role="status"]')).not.toBeNull();
    expect(submit).toHaveBeenCalledOnce();
  });

  it("announces a failure as an alert with a direct email fallback", async () => {
    submit.mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<Contact />);
    fillValid();
    fireEvent.click(submitButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/could not be sent/);
    expect(alert.querySelector("a[href^='mailto:']")).not.toBeNull();
  });

  it("groups the message types and exposes the selected one", () => {
    render(<Contact />);
    const group = screen.getByRole("group", { name: /what brings you here/i });
    expect(group).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /book a call/i }));
    expect(screen.getByRole("button", { name: /book a call/i })).toHaveAttribute("aria-pressed", "true");
  });

  it("requires a day and a time when booking a call", async () => {
    render(<Contact />);
    fireEvent.click(screen.getByRole("button", { name: /book a call/i }));
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: /request call/i }));
    const day = screen.getByRole("combobox", { name: /day/i });
    await waitFor(() => expect(day).toHaveFocus());
    expect(day).toHaveAttribute("aria-invalid", "true");
    expect(day).toHaveAttribute("aria-required", "true");
    expect(day).toHaveAccessibleDescription("Choose a day for the call.");
  });
});
