import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const h = vi.hoisted(() => ({
  addDoc: vi.fn(),
  notify: vi.fn(async () => {}),
}));

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: true, hasRequiredConfig: true }));
vi.mock("@/lib/firestore-client", () => ({ getDb: async () => ({ __mock: "db" }) }));
vi.mock("@/lib/notify", () => ({ notifyOwner: h.notify }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  addDoc: h.addDoc,
}));
vi.mock("@/hooks/useProjects", () => ({
  useProjects: () => ({ projects: [{ id: "p1", title: "Nava PMS — Hospitality Property Management Front-End", disabled: false }] }),
}));

import TestimonialRequest from "@/pages/TestimonialRequest";

const TEXT = "Mounir rebuilt our checkout in three weeks and it has been rock solid since.";

const open = (url = "/testimonial") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/testimonial" element={<TestimonialRequest />} />
      </Routes>
    </MemoryRouter>,
  );

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^your name/i), "Ada Lovelace");
  await user.type(screen.getByLabelText(/^your role/i), "CTO");
  await user.type(screen.getByLabelText(/^company/i), "Engines");
  await user.type(screen.getByLabelText(/^your testimonial/i), TEXT);
  await user.click(screen.getByLabelText(/i agree/i));
}

beforeEach(() => {
  h.addDoc.mockReset();
  h.notify.mockClear();
  document.head.innerHTML = '<meta name="robots" content="index, follow">';
});

describe("/testimonial page", () => {
  it("is noindex with its own title", () => {
    open();
    expect(document.title).toBe("Share your feedback — Mounir Abderrahmani");
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
    expect(screen.getByRole("heading", { level: 1, name: /how was working together/i })).toBeInTheDocument();
  });

  it("shows inline errors and a summary, and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: /send testimonial/i }));
    expect(screen.getByText("4 fields need attention:")).toBeInTheDocument();
    const name = screen.getByLabelText(/^your name/i);
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name.getAttribute("aria-describedby")).toBe("tf-name-error");
    expect(screen.getByLabelText(/^your testimonial/i).getAttribute("aria-describedby")).toBe("tf-content-hint tf-content-error");
    expect(h.addDoc).not.toHaveBeenCalled();

    // Errors clear as their fields are fixed.
    await user.type(name, "Ada");
    expect(screen.getByText("3 fields need attention:")).toBeInTheDocument();
    // Summary links move focus to the field.
    await user.click(screen.getByRole("link", { name: /permission to publish/i }));
    expect(screen.getByLabelText(/i agree/i)).toHaveFocus();
  });

  it("stores a pending submission, notifies the owner and confirms with focus", async () => {
    h.addDoc.mockResolvedValueOnce({ id: "s1" });
    const user = userEvent.setup();
    open();
    await fill(user);
    await user.click(screen.getByRole("radio", { name: /4 stars/i }));
    await user.click(screen.getByRole("button", { name: /send testimonial/i }));

    const heading = await screen.findByRole("heading", { name: "Thank you!" });
    await waitFor(() => expect(heading).toHaveFocus());
    const [col, stored] = h.addDoc.mock.calls[0];
    expect(col).toEqual({ name: "testimonial_submissions" });
    expect(stored).toEqual({
      name: "Ada Lovelace",
      role: "CTO",
      company: "Engines",
      rating: 4,
      content: TEXT,
      consent: true,
      status: "pending",
      createdAt: expect.any(Number),
    });
    expect(h.notify).toHaveBeenCalledWith(expect.objectContaining({ kind: "testimonial", id: "s1", name: "Ada Lovelace", rating: 4, message: TEXT }));
  });

  it("does not wait for the notification", async () => {
    h.addDoc.mockResolvedValueOnce({ id: "s2" });
    h.notify.mockImplementationOnce(() => new Promise(() => {}));
    const user = userEvent.setup();
    open();
    await fill(user);
    await user.click(screen.getByRole("button", { name: /send testimonial/i }));
    expect(await screen.findByRole("heading", { name: "Thank you!" })).toBeInTheDocument();
  });

  it("prefills the project from ?project= and stores the slug", async () => {
    h.addDoc.mockResolvedValueOnce({ id: "s3" });
    const user = userEvent.setup();
    open("/testimonial?project=nava-pms");
    expect(screen.getByText("Nava PMS")).toBeInTheDocument();
    expect(screen.getByLabelText(/^project or how/i)).toHaveValue("Nava PMS");
    await fill(user);
    await user.click(screen.getByRole("button", { name: /send testimonial/i }));
    await screen.findByRole("heading", { name: "Thank you!" });
    expect(h.addDoc.mock.calls[0][1]).toMatchObject({ project: "Nava PMS", projectSlug: "nava-pms" });
  });

  it("ignores a malformed project parameter", () => {
    open("/testimonial?project=%3Cscript%3E");
    expect(screen.getByLabelText(/^project or how/i)).toHaveValue("");
    expect(screen.queryByText(/^About:/)).toBeNull();
  });

  it("pretends success when the honeypot is filled and stores nothing", async () => {
    const user = userEvent.setup();
    const { container } = open();
    await fill(user);
    await user.type(container.querySelector<HTMLInputElement>("#tf-website")!, "spam");
    await user.click(screen.getByRole("button", { name: /send testimonial/i }));
    expect(await screen.findByRole("heading", { name: "Thank you!" })).toBeInTheDocument();
    expect(h.addDoc).not.toHaveBeenCalled();
    expect(h.notify).not.toHaveBeenCalled();
  });

  it("keeps the text and offers email when the write fails", async () => {
    h.addDoc.mockRejectedValueOnce(Object.assign(new Error("denied"), { code: "permission-denied" }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    open();
    await fill(user);
    await user.click(screen.getByRole("button", { name: /send testimonial/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be sent/i);
    expect(screen.getByLabelText(/^your testimonial/i)).toHaveValue(TEXT);
    expect(h.notify).not.toHaveBeenCalled();
  });
});
