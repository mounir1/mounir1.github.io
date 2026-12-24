import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown, postSlug, readingMinutes, safeHref, sortPosts, type Post } from "./blog";

describe("blog", () => {
  it("makes URL slugs", () => {
    expect(postSlug("Migrating Magento 2 → Odoo: lessons & pitfalls")).toBe("migrating-magento-2-odoo-lessons-and-pitfalls");
    expect(postSlug("  Été à Alger  ")).toBe("ete-a-alger");
  });

  it("estimates reading time", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes("word ".repeat(1100))).toBe(5);
  });

  it("parses the supported block subset", () => {
    const blocks = parseMarkdown("## Title\n\nFirst line\nsame paragraph\n\n- a\n- b\n\n1. one\n2. two\n\n> quote\n\n```\nconst x = 1;\n```");
    expect(blocks.map((b) => b.kind)).toEqual(["h2", "p", "ul", "ol", "quote", "code"]);
    expect(blocks[1]).toEqual({ kind: "p", inline: [{ kind: "text", text: "First line same paragraph" }] });
    expect(blocks[2]).toMatchObject({ kind: "ul", items: [[{ text: "a" }], [{ text: "b" }]] });
    expect(blocks[5]).toEqual({ kind: "code", text: "const x = 1;" });
  });

  it("parses inline marks and refuses unsafe links", () => {
    expect(parseInline("a **b** *c* `d` [e](https://x.dev)")).toEqual([
      { kind: "text", text: "a " },
      { kind: "bold", text: "b" },
      { kind: "text", text: " " },
      { kind: "italic", text: "c" },
      { kind: "text", text: " " },
      { kind: "code", text: "d" },
      { kind: "text", text: " " },
      { kind: "link", text: "e", href: "https://x.dev" },
    ]);
    expect(parseInline("[x](javascript:alert(1))")[0].kind).toBe("text");
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("/projects/nava-pms/")).toBe("/projects/nava-pms/");
  });

  it("sorts newest first", () => {
    const p = (id: string, publishedAt: number) => ({ id, publishedAt, createdAt: 0 }) as Post;
    expect(sortPosts([p("a", 1), p("b", 3), p("c", 2)]).map((x) => x.id)).toEqual(["b", "c", "a"]);
  });
});
