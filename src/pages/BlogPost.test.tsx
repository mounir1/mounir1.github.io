import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { normalizePost, type Post } from "@/lib/blog";

const state = vi.hoisted(() => ({ posts: [] as Post[], loading: false }));
vi.mock("@/hooks/usePosts", () => ({ usePosts: () => state }));

import BlogPost from "@/pages/BlogPost";
import { Blog } from "@/components/sections/blog";

const post = (id: string, over: Record<string, unknown> = {}) =>
  normalizePost(id, {
    title: `Post ${id}`,
    slug: id,
    excerpt: `Excerpt ${id}`,
    content: "## Heading\n\nSome words here.",
    tags: ["react"],
    published: true,
    publishedAt: Date.UTC(2026, 5, 10, 12),
    createdAt: Date.UTC(2026, 5, 1),
    updatedAt: Date.UTC(2026, 5, 12),
    ...over,
  });

const openPost = (slug: string) =>
  render(
    <MemoryRouter initialEntries={[`/blog/${slug}/`]}>
      <Routes>
        <Route path="/blog/:slug/" element={<BlogPost />} />
      </Routes>
    </MemoryRouter>,
  );

const ldJson = () => document.head.querySelector<HTMLScriptElement>("script[data-blog-post]");

beforeEach(() => {
  state.posts = [];
  state.loading = false;
  window.scrollTo = vi.fn();
  document.title = "";
});

describe("BlogPost page", () => {
  it("is the 404 page for an unknown slug once loading is done", () => {
    state.posts = [post("a")];
    openPost("missing");
    expect(screen.getByRole("heading", { name: "This page does not exist" })).toBeInTheDocument();
    expect(document.title).toBe("Page not found — Mounir Abderrahmani");
  });

  it("shows a busy skeleton, not a 404, while posts are still loading", () => {
    state.loading = true;
    openPost("a");
    expect(screen.queryByText("This page does not exist")).toBeNull();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("renders the post and sets title, description and article structured data", () => {
    state.posts = [post("a"), post("b"), post("c"), post("d")];
    const { unmount } = openPost("a");
    expect(screen.getByRole("heading", { level: 1, name: "Post a" })).toBeInTheDocument();
    expect(document.title).toBe("Post a — Mounir Abderrahmani");
    expect(screen.getByText("10 Jun 2026").closest("time")).toHaveAttribute("dateTime", "2026-06-10T12:00:00.000Z");

    const ld = JSON.parse(ldJson()!.textContent!);
    expect(ld).toMatchObject({
      "@type": "BlogPosting",
      headline: "Post a",
      datePublished: "2026-06-10T12:00:00.000Z",
      dateModified: "2026-06-12T00:00:00.000Z",
      mainEntityOfPage: "https://mounir1.github.io/blog/a/",
      keywords: "react",
    });
    // Two "read next" links, never the current post.
    const next = screen.getByRole("navigation", { name: "More posts" });
    expect(next.querySelectorAll("a")).toHaveLength(2);
    expect(next).not.toHaveTextContent("Post a");

    unmount();
    expect(ldJson()).toBeNull();
  });

  // Regression: a post doc with no dates, excerpt or content threw
  // (`new Date(undefined).toISOString()`, `excerpt.slice`) and blanked the page.
  it("renders a hand-made post with only a title and slug", () => {
    state.posts = [normalizePost("x", { title: "Bare", slug: "bare", published: true })];
    expect(() => openPost("bare")).not.toThrow();
    expect(screen.getByRole("heading", { level: 1, name: "Bare" })).toBeInTheDocument();
    const ld = JSON.parse(ldJson()!.textContent!);
    expect(ld).not.toHaveProperty("datePublished");
    expect(ld.headline).toBe("Bare");
  });
});

describe("Blog section (home page)", () => {
  it("renders nothing at all when there are no posts", () => {
    const { container } = render(
      <MemoryRouter>
        <Blog />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows at most three posts, linking to their pages", () => {
    state.posts = ["a", "b", "c", "d"].map((id) => post(id));
    render(
      <MemoryRouter>
        <Blog />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAttribute("href", "/blog/a/");
    expect(document.getElementById("blog")).not.toBeNull();
  });

  it("renders an undated post without throwing", () => {
    state.posts = [normalizePost("u", { title: "Undated", slug: "u", published: true })];
    render(
      <MemoryRouter>
        <Blog />
      </MemoryRouter>,
    );
    expect(screen.getByText("Undated")).toBeInTheDocument();
  });
});
