import { describe, expect, it } from "vitest";
import { formatPostDate, isoDate, normalizePost, sortPosts } from "@/lib/blog";

describe("normalizePost", () => {
  it("keeps a well-formed post as is", () => {
    const p = normalizePost("p1", {
      title: "Hello",
      slug: "hello",
      excerpt: "E",
      content: "Body",
      tags: ["a"],
      coverImage: "/c.webp",
      published: true,
      publishedAt: 10,
      createdAt: 5,
      updatedAt: 20,
    });
    expect(p).toEqual({
      id: "p1",
      title: "Hello",
      slug: "hello",
      excerpt: "E",
      content: "Body",
      tags: ["a"],
      coverImage: "/c.webp",
      published: true,
      publishedAt: 10,
      createdAt: 5,
      updatedAt: 20,
    });
  });

  // Regression: a hand-made doc with only a title threw in `excerpt.slice`,
  // `content.trim` and `new Date(undefined).toISOString()` on the post page.
  it("fills every field a near-empty doc lacks", () => {
    const p = normalizePost("abc", { title: "Only a title", published: true });
    expect(p.slug).toBe("only-a-title");
    expect(p.excerpt).toBe("");
    expect(p.content).toBe("");
    expect(p.tags).toEqual([]);
    expect(p.publishedAt).toBe(0);
    expect(p).not.toHaveProperty("coverImage");
  });

  it("uses the doc id as the slug when the title gives none", () => {
    expect(normalizePost("xyz", { title: "مرحبا" }).slug).toBe("xyz");
  });

  it("reads Firestore Timestamps and a single string tag", () => {
    const p = normalizePost("t", { title: "T", publishedAt: { seconds: 1700000000, nanoseconds: 0 }, tags: "react" });
    expect(p.publishedAt).toBe(1700000000000);
    expect(p.tags).toEqual(["react"]);
  });

  it("only `published: true` counts as published", () => {
    expect(normalizePost("a", { published: "true" }).published).toBe(false);
  });
});

describe("dates without a value", () => {
  it("isoDate is undefined instead of throwing on 0 or NaN", () => {
    expect(isoDate(0)).toBeUndefined();
    expect(isoDate(Number.NaN)).toBeUndefined();
    expect(isoDate(Date.UTC(2026, 0, 2))).toBe("2026-01-02T00:00:00.000Z");
  });

  it("formatPostDate is empty rather than 'Invalid Date' or 1 Jan 1970", () => {
    expect(formatPostDate(0)).toBe("");
    expect(formatPostDate(Number.NaN)).toBe("");
  });

  it("sortPosts puts undated posts last", () => {
    const posts = [normalizePost("a", { title: "A" }), normalizePost("b", { title: "B", publishedAt: 5 })];
    expect(sortPosts(posts).map((p) => p.id)).toEqual(["b", "a"]);
  });
});
