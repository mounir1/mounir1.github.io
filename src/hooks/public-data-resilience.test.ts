import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

vi.mock("@/lib/firebase-config", () => ({ isFirebaseEnabled: true, hasRequiredConfig: true }));
vi.mock("@/lib/firestore-sdk", async () => ({
  loadFirestore: (await import("@/test/firestore-mock")).firestoreMock.load,
}));

import { firestoreMock as fs } from "@/test/firestore-mock";
import { useProjects } from "@/hooks/useProjects";
import { useUpcoming, DEFAULT_UPCOMING } from "@/hooks/useUpcoming";
import { usePosts } from "@/hooks/usePosts";
import { useExperience } from "@/hooks/useExperience";
import { useSkills } from "@/hooks/useSkills";
import { useTestimonials } from "@/hooks/useTestimonials";
import { useSettings, DEFAULT_SETTINGS } from "@/hooks/useSettings";
import { initialProjects } from "@/data/initial-projects";

const listening = (path: string) => waitFor(() => expect(fs.listeners.has(path)).toBe(true));

/**
 * Every public hook gets the same two hostile inputs: documents with missing
 * and wrong-typed fields (hand edits in the console, older admin versions)
 * and a listener that fails (offline, rules denial). Neither may leave the
 * UI with a value it calls string/array methods on and crashes.
 */
describe("public data hooks with malformed documents", () => {
  it("useProjects coerces display fields and keeps the rest", async () => {
    const { result } = renderHook(() => useProjects());
    await listening("projects");
    act(() =>
      fs.emit("projects", [
        { id: "bad", data: { title: 7, technologies: "React", achievements: null, featured: "yes", priority: "80", liveUrl: "https://x.dev" } },
        { id: "empty", data: {} },
      ]),
    );
    const bad = result.current.projects.find((p) => p.id === "bad")!;
    expect(bad).toMatchObject({ title: "7", description: "", technologies: ["React"], achievements: [], featured: false, priority: 80, liveUrl: "https://x.dev" });
    const empty = result.current.projects.find((p) => p.id === "empty")!;
    expect(empty).toMatchObject({ title: "", description: "", category: "", technologies: [], tags: [] });
    // Sorted by the coerced priority: "80" no longer compares as a string.
    expect(result.current.projects[0].id).toBe("bad");
  });

  it("useProjects falls back to the seed (minus disabled) when Firestore is unreachable", async () => {
    const { result } = renderHook(() => useProjects());
    await listening("projects");
    act(() => fs.fail("projects"));
    expect(result.current.loading).toBe(false);
    expect(result.current.projects.length).toBe(initialProjects.filter((p) => !p.disabled).length);
  });

  it("useUpcoming coerces lists, statuses and target dates", async () => {
    const { result } = renderHook(() => useUpcoming());
    await listening("upcoming_projects");
    act(() =>
      fs.emit("upcoming_projects", [
        { id: "x", data: { title: "X", technologies: "Kafka", status: "launched", targetDate: 2027, updatedAt: { seconds: 1, nanoseconds: 0 } } },
      ]),
    );
    expect(result.current.upcoming[0]).toMatchObject({
      id: "x",
      technologies: ["Kafka"],
      status: "idea",
      targetDate: "2027",
      updatedAt: 1000,
      publicVisible: true,
    });
  });

  it("useUpcoming shows the defaults when Firestore is unreachable", async () => {
    localStorage.removeItem("portfolio_upcoming");
    const { result } = renderHook(() => useUpcoming());
    await listening("upcoming_projects");
    act(() => fs.fail("upcoming_projects"));
    expect(result.current.upcoming).toEqual(DEFAULT_UPCOMING);
  });

  it("usePosts normalises posts and stays empty (section hidden) on failure", async () => {
    const { result, unmount } = renderHook(() => usePosts());
    await listening("posts");
    act(() => fs.emit("posts", [{ id: "p", data: { title: "Hi", published: true, tags: "a" } }]));
    expect(result.current.posts[0]).toMatchObject({ slug: "hi", excerpt: "", content: "", tags: ["a"], publishedAt: 0 });
    unmount();

    const second = renderHook(() => usePosts());
    await listening("posts");
    act(() => fs.fail("posts"));
    expect(second.result.current).toEqual({ posts: [], loading: false });
  });

  it("useExperience coerces company and lists", async () => {
    const { result } = renderHook(() => useExperience());
    await listening("experiences");
    act(() => fs.emit("experiences", [{ id: "e", data: { title: "Dev", technologies: "Go", achievements: [1, null] } }]));
    expect(result.current.experiences[0]).toMatchObject({ company: "", technologies: ["Go"], achievements: ["1"], current: false });
  });

  it("useSkills coerces level and languageLevel", async () => {
    const { result } = renderHook(() => useSkills());
    await listening("skills");
    act(() => fs.emit("skills", [{ id: "s", data: { name: "French", category: "Languages", level: "140", languageLevel: 3 } }]));
    expect(result.current.skills[0]).toMatchObject({ level: 100, languageLevel: "3", yearsOfExperience: 0 });
  });

  it("useTestimonials: a null author falls back to the legacy clientName, not null", async () => {
    const { result } = renderHook(() => useTestimonials());
    await listening("testimonials");
    act(() =>
      fs.emit("testimonials", [
        { id: "t1", data: { author: null, clientName: "Legacy Name", content: "Great", rating: "4" } },
        { id: "t2", data: {} },
      ]),
    );
    const [t1, t2] = [...result.current.testimonials].sort((a, b) => a.id.localeCompare(b.id));
    expect(t1).toMatchObject({ author: "Legacy Name", content: "Great", rating: 4 });
    expect(t2).toMatchObject({ author: "", role: "", content: "", rating: 0 });
  });

  it("useSettings keeps defaults for null and wrong-typed fields", async () => {
    const { result } = renderHook(() => useSettings());
    await listening("settings/site");
    act(() => fs.emitDoc("settings/site", { personalInfo: { name: null, title: 5 } }));
    expect(result.current.settings.personalInfo.name).toBe(DEFAULT_SETTINGS.personalInfo.name);
    expect(result.current.settings.personalInfo.title).toBe("5");
  });

  it("useSettings keeps the defaults when the doc is missing or the read fails", async () => {
    const { result } = renderHook(() => useSettings());
    await listening("settings/site");
    act(() => fs.emitDoc("settings/site", undefined));
    expect(result.current.settings).toEqual(DEFAULT_SETTINGS);
    act(() => fs.fail("settings/site"));
    expect(result.current.loading).toBe(false);
  });
});
