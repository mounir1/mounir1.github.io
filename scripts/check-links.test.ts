import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { collectUrls, fromValue } from "./check-links.mjs";

describe("check-links", () => {
  it("decodes Firestore REST values, nested maps and arrays included", () => {
    const doc = fromValue({
      mapValue: {
        fields: {
          title: { stringValue: "A" },
          featured: { booleanValue: true },
          priority: { integerValue: "90" },
          tags: { arrayValue: { values: [{ stringValue: "x" }] } },
          clientInfo: { mapValue: { fields: { url: { stringValue: "https://client.example" } } } },
        },
      },
    });
    expect(doc).toEqual({ title: "A", featured: true, priority: 90, tags: ["x"], clientInfo: { url: "https://client.example" } });
  });

  it("collects only URL fields with http(s) values", () => {
    const urls = collectUrls(
      { liveUrl: "https://a.example", githubUrl: "", image: "https://img.example/x.png", logo: "/x.svg", clientInfo: { url: "https://c.example" } },
      "projects/A",
    );
    expect(urls).toEqual([
      { url: "https://a.example", where: "projects/A.liveUrl" },
      { url: "https://c.example", where: "projects/A.clientInfo.url" },
    ]);
  });
});
