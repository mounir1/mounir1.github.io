import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const TEXT = "Mounir rebuilt our checkout in three weeks and it has been rock solid since.";

const h = vi.hoisted(() => ({
  docs: [] as { id: string; data: Record<string, unknown> }[],
  addDoc: vi.fn(async (_col: unknown, _data: unknown) => ({ id: "t-new" })),
  updateDoc: vi.fn(async (_ref: unknown, _data: unknown) => undefined),
  logAdminEvent: vi.fn(),
  trash: vi.fn(async () => true),
  toast: vi.fn(),
}));

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: true, hasRequiredConfig: true }));
vi.mock("@/lib/firestore-client", () => ({ getDb: async () => ({ __mock: "db" }) }));
vi.mock("@/lib/notify", () => ({ notifyOwner: vi.fn() }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  doc: (_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` }),
  onSnapshot: (_q: unknown, next: (snap: unknown) => void) => {
    next({ docs: h.docs.map((d) => ({ id: d.id, data: () => d.data })) });
    return () => {};
  },
  addDoc: h.addDoc,
  updateDoc: h.updateDoc,
}));
vi.mock("@/lib/admin-events", () => ({ logAdminEvent: h.logAdminEvent }));
vi.mock("@/components/admin/use-trash-delete", () => ({ useTrashDelete: () => h.trash }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/hooks/useProjects", () => ({
  useProjects: () => ({
    projects: [
      { id: "p1", title: "Nava PMS — Hospitality Property Management Front-End", disabled: false },
      { id: "p2", title: "Hidden — project", disabled: true },
    ],
  }),
}));

import { TestimonialSubmissions } from "@/components/admin/TestimonialSubmissions";

const sub = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  data: {
    name: `Client ${id}`,
    role: "CTO",
    company: "Engines",
    url: "https://www.linkedin.com/in/client",
    project: "Checkout",
    projectSlug: "nava-pms",
    rating: 5,
    content: TEXT,
    consent: true,
    status: "pending",
    createdAt: Date.UTC(2026, 11, 20),
    ...over,
  },
});

beforeEach(() => {
  // jsdom lacks the pointer-capture and scroll APIs Radix Select calls.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  vi.clearAllMocks();
  h.docs = [sub("a"), sub("b", { createdAt: Date.UTC(2026, 11, 21) }), sub("c", { status: "approved", testimonialId: "t1" })];
});

describe("TestimonialSubmissions", () => {
  it("lists pending submissions newest first with a pending count", async () => {
    render(<TestimonialSubmissions />);
    const list = await screen.findByRole("list", { name: "Pending submissions" });
    const names = within(list).getAllByText(/^Client /).map((n) => n.textContent);
    expect(names).toEqual(["Client b", "Client a"]);
    expect(screen.getByLabelText("2 pending")).toHaveTextContent("2");
    expect(screen.queryByRole("list", { name: "Reviewed submissions" })).toBeNull();
    await userEvent.setup().click(screen.getByRole("button", { name: /show reviewed \(1\)/i }));
    expect(within(screen.getByRole("list", { name: "Reviewed submissions" })).getByText("approved")).toBeInTheDocument();
  });

  it("approve publishes the public shape, then marks the submission approved", async () => {
    const user = userEvent.setup();
    render(<TestimonialSubmissions />);
    await user.click(await screen.findByRole("button", { name: "Approve testimonial from Client a" }));

    await waitFor(() => expect(h.updateDoc).toHaveBeenCalled());
    const [col, published] = h.addDoc.mock.calls[0] as [{ name: string }, Record<string, unknown>];
    expect(col.name).toBe("testimonials");
    expect(published).toMatchObject({
      author: "Client a",
      role: "CTO",
      company: "Engines",
      linkedin: "https://www.linkedin.com/in/client",
      content: TEXT,
      rating: 5,
      projectName: "Checkout",
      source: "direct",
      featured: false,
      disabled: false,
      submissionId: "a",
    });
    const [ref, patch] = h.updateDoc.mock.calls[0] as [{ path: string }, Record<string, unknown>];
    expect(ref.path).toBe("testimonial_submissions/a");
    expect(patch).toMatchObject({ status: "approved", testimonialId: "t-new" });
    expect(h.logAdminEvent).toHaveBeenCalledWith("content.created", "Approved testimonial from Client a", "testimonials", "t-new");
    // Order matters: never mark approved if the publish failed.
    expect(h.addDoc.mock.invocationCallOrder[0]).toBeLessThan(h.updateDoc.mock.invocationCallOrder[0]);
  });

  it("does not mark the submission approved when publishing fails", async () => {
    h.addDoc.mockRejectedValueOnce(new Error("permission-denied"));
    const user = userEvent.setup();
    render(<TestimonialSubmissions />);
    await user.click(await screen.findByRole("button", { name: "Approve testimonial from Client a" }));
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Could not approve" })));
    expect(h.updateDoc).not.toHaveBeenCalled();
    expect(h.logAdminEvent).not.toHaveBeenCalled();
  });

  it("edit before approve publishes the edited text", async () => {
    const user = userEvent.setup();
    render(<TestimonialSubmissions />);
    await user.click(await screen.findByRole("button", { name: "Edit, then approve testimonial from Client a" }));
    const dialog = await screen.findByRole("dialog");
    const content = within(dialog).getByLabelText("Testimonial");
    await user.clear(content);
    await user.type(content, "Edited: a careful, fast and very communicative developer.");
    await user.clear(within(dialog).getByLabelText("Company"));
    await user.click(within(dialog).getByRole("button", { name: "Approve with edits" }));
    await waitFor(() => expect(h.addDoc).toHaveBeenCalled());
    expect(h.addDoc.mock.calls[0][1]).toMatchObject({ content: "Edited: a careful, fast and very communicative developer.", company: "" });
  });

  it("reject marks the submission rejected and logs it", async () => {
    const user = userEvent.setup();
    render(<TestimonialSubmissions />);
    await user.click(await screen.findByRole("button", { name: "Reject testimonial from Client b" }));
    await waitFor(() => expect(h.updateDoc).toHaveBeenCalled());
    expect(h.updateDoc.mock.calls[0]).toEqual([{ path: "testimonial_submissions/b" }, expect.objectContaining({ status: "rejected" })]);
    expect(h.addDoc).not.toHaveBeenCalled();
    expect(h.logAdminEvent).toHaveBeenCalledWith("content.updated", "Rejected testimonial submission from Client b", "testimonial_submissions", "b");
  });

  it("trash goes through the restorable delete flow", async () => {
    const user = userEvent.setup();
    render(<TestimonialSubmissions />);
    await user.click(await screen.findByRole("button", { name: "Move submission from Client a to Trash" }));
    expect(h.trash).toHaveBeenCalledWith("testimonial_submissions", "a", "Client a — Engines", "submission");
  });

  it("copies the request link, per project when one is chosen", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<TestimonialSubmissions />);
    await user.click(screen.getByRole("button", { name: /copy request link/i }));
    expect(writeText).toHaveBeenLastCalledWith(`${window.location.origin}/testimonial/`);

    await user.click(screen.getByRole("combobox", { name: "Project for the request link" }));
    expect(screen.queryByRole("option", { name: "Hidden" })).toBeNull();
    await user.click(await screen.findByRole("option", { name: "Nava PMS" }));
    await user.click(screen.getByRole("button", { name: /copy request link/i }));
    expect(writeText).toHaveBeenLastCalledWith(`${window.location.origin}/testimonial/?project=nava-pms`);
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Request link copied" }));
  });

  it("shows an empty state when nothing is pending", async () => {
    h.docs = [];
    render(<TestimonialSubmissions />);
    expect(await screen.findByText(/no testimonials waiting/i)).toBeInTheDocument();
    expect(screen.getByLabelText("0 pending")).toBeInTheDocument();
  });
});
