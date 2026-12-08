import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Progress } from "./progress";

describe("Progress", () => {
  // Regression: `value` was destructured for the indicator transform but never
  // forwarded to the Radix root, so every bar rendered data-state="indeterminate"
  // with no aria-valuenow and screen readers announced no level at all.
  it("exposes its value to assistive technology", () => {
    render(<Progress value={72} aria-label="React proficiency" />);
    const bar = screen.getByRole("progressbar", { name: "React proficiency" });
    expect(bar).toHaveAttribute("aria-valuenow", "72");
    expect(bar).toHaveAttribute("data-state", "loading");
  });
});
