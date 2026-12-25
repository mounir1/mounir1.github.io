import { describe, expect, it } from "vitest";
import { normalizeText, scoreItem, searchItems, type SearchItem } from "./command-search";

const items: SearchItem[] = [
  { id: "nava", title: "Nava PMS — Hospitality management", keywords: ["Hospitality Solutions", "React", "Node.js"] },
  { id: "quickkeep", title: "QuickKeep", keywords: ["Web Application", "TypeScript", "Firebase"] },
  { id: "cafe", title: "Café Société", keywords: ["E-commerce", "Vue"] },
  { id: "skills", title: "Skills", keywords: ["stack", "technologies"] },
];
const ids = (q: string) => searchItems(items, q).map((i) => i.id);

describe("normalizeText", () => {
  it("drops case, accents and punctuation", () => {
    expect(normalizeText("Café — Société & Co.")).toBe("cafe societe and co");
    expect(normalizeText("Node.js")).toBe("node js");
    expect(normalizeText("C# / C++")).toBe("c# c++");
  });
});

describe("searchItems", () => {
  it("returns everything, in order, for an empty or blank query", () => {
    expect(ids("")).toEqual(["nava", "quickkeep", "cafe", "skills"]);
    expect(ids("   ")).toEqual(["nava", "quickkeep", "cafe", "skills"]);
  });

  it("is case- and diacritic-insensitive", () => {
    expect(ids("CAFE")).toEqual(["cafe"]);
    expect(ids("société")).toEqual(["cafe"]);
    expect(ids("quick")).toEqual(["quickkeep"]);
  });

  it("matches word prefixes in the title and in keywords", () => {
    expect(ids("pms")).toEqual(["nava"]);
    expect(ids("hosp")).toEqual(["nava"]);
    expect(ids("type")).toEqual(["quickkeep"]);
    expect(ids("node.js")).toEqual(["nava"]);
  });

  it("requires every query word to match", () => {
    expect(ids("nava react")).toEqual(["nava"]);
    expect(ids("nava vue")).toEqual([]);
    expect(ids("zzz")).toEqual([]);
  });

  it("falls back to matches inside a word", () => {
    expect(ids("keep")).toEqual(["quickkeep"]);
    expect(ids("base")).toEqual(["quickkeep"]);
  });

  it("ranks title prefixes above keyword hits above infix hits", () => {
    const list: SearchItem[] = [
      { id: "infix", title: "Unreactive" },
      { id: "keyword", title: "Dashboard", keywords: ["React"] },
      { id: "title", title: "React Native app" },
    ];
    expect(searchItems(list, "react").map((i) => i.id)).toEqual(["title", "keyword", "infix"]);
  });

  it("puts an exact title first", () => {
    const list: SearchItem[] = [
      { id: "long", title: "Skills matrix" },
      { id: "exact", title: "Skills" },
    ];
    expect(searchItems(list, "skills").map((i) => i.id)).toEqual(["exact", "long"]);
    expect(scoreItem(list[1], "skills")).toBeGreaterThan(scoreItem(list[0], "skills"));
  });
});
