import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  updateDoc: vi.fn(async (_ref: unknown, _data: unknown) => undefined),
  moveToTrash: vi.fn(async () => "t"),
  logAdminEvent: vi.fn(),
  confirm: vi.fn(async () => true),
}));

vi.mock("@/lib/firebase", () => ({ db: { __db: true }, isFirebaseEnabled: true }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/lib/admin-trash", () => ({ moveToTrash: mocks.moveToTrash }));
vi.mock("@/lib/admin-events", () => ({ logAdminEvent: mocks.logAdminEvent }));
vi.mock("@/components/admin/confirm-store", () => ({ confirmAction: mocks.confirm }));
vi.mock("@/components/admin/use-trash-delete", () => ({ useTrashDelete: () => vi.fn() }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: (_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` }),
  addDoc: vi.fn(),
  updateDoc: mocks.updateDoc,
}));
vi.mock("@/hooks/useProjects", async (orig) => {
  const actual = await orig<typeof import("@/hooks/useProjects")>();
  const make = (id: string, title: string, priority: number) => ({
    ...actual.DEFAULT_PROJECT, id, title, priority, category: "Web Application", technologies: [], featured: false, disabled: false,
  });
  return {
    ...actual,
    useProjects: () => ({
      projects: [make("a", "Alpha — one", 3), make("b", "Beta — two", 2), make("c", "Gamma — three", 1)],
      featured: [], others: [], loading: false, error: null,
    }),
  };
});

import { ProjectsTab } from "@/components/admin/tabs/ProjectsTab";

beforeEach(() => vi.clearAllMocks());

describe("ProjectsTab bulk actions", () => {
  it("hides only the selected projects in one go", async () => {
    const user = userEvent.setup();
    render(<ProjectsTab />);
    await user.click(screen.getByRole("checkbox", { name: "Select Alpha — one" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Gamma — three" }));
    expect(screen.getByText("2 selected")).toBeTruthy();

    const bar = screen.getByText("2 selected").parentElement!;
    await user.click(within(bar).getByRole("button", { name: /hide/i }));

    expect(mocks.updateDoc).toHaveBeenCalledTimes(2);
    const paths = mocks.updateDoc.mock.calls.map((c) => (c[0] as { path: string }).path).sort();
    expect(paths).toEqual(["projects/a", "projects/c"]);
    expect(mocks.updateDoc.mock.calls[0][1]).toMatchObject({ disabled: true });
    expect(screen.queryByText("2 selected")).toBeNull();
  });

  it("asks once, then moves every selected project to Trash", async () => {
    const user = userEvent.setup();
    render(<ProjectsTab />);
    await user.click(screen.getByRole("checkbox", { name: /select all shown/i }));
    const bar = screen.getByText("3 selected").parentElement!;
    await user.click(within(bar).getByRole("button", { name: /move to trash/i }));
    expect(mocks.confirm).toHaveBeenCalledTimes(1);
    expect(mocks.moveToTrash).toHaveBeenCalledTimes(3);
  });
});
