import { describe, expect, it } from "vitest";
import { deepMerge, DEFAULT_SETTINGS, type SiteSettings } from "@/hooks/useSettings";

const merge = (override: unknown) => deepMerge(DEFAULT_SETTINGS, override) as SiteSettings;

// The navigation and hero render eagerly, outside any section error boundary,
// and call personalInfo.name.split() / title.split(). One wrong-typed field in
// the settings doc used to replace the whole site with the error page.
describe("deepMerge with malformed settings docs", () => {
  it("falls back to the default when a stored value is null", () => {
    const s = merge({ personalInfo: { name: null, title: null } });
    expect(s.personalInfo.name).toBe(DEFAULT_SETTINGS.personalInfo.name);
    expect(s.personalInfo.title).toBe(DEFAULT_SETTINGS.personalInfo.title);
    expect(() => s.personalInfo.name.split(" ")).not.toThrow();
  });

  it("stringifies a number or boolean stored where text is expected", () => {
    const s = merge({ personalInfo: { name: 42, location: true } });
    expect(s.personalInfo.name).toBe("42");
    expect(s.personalInfo.location).toBe("true");
  });

  it("ignores an object or array stored where text is expected", () => {
    const s = merge({ personalInfo: { name: { first: "M" }, title: ["Dev"] } });
    expect(s.personalInfo.name).toBe(DEFAULT_SETTINGS.personalInfo.name);
    expect(s.personalInfo.title).toBe(DEFAULT_SETTINGS.personalInfo.title);
  });

  it("ignores a scalar stored where a group or list is expected", () => {
    const s = merge({ personalInfo: "Mounir", seo: { keywords: "react" } });
    expect(s.personalInfo).toEqual(DEFAULT_SETTINGS.personalInfo);
    expect(s.seo.keywords).toEqual(DEFAULT_SETTINGS.seo.keywords);
  });

  it("still applies well-typed values, including empty strings and false", () => {
    const s = merge({ personalInfo: { name: "Jane Doe", tagline: "" }, features: { showBlog: true, showTestimonials: false } });
    expect(s.personalInfo.name).toBe("Jane Doe");
    expect(s.personalInfo.tagline).toBe("");
    expect(s.features.showBlog).toBe(true);
    expect(s.features.showTestimonials).toBe(false);
  });

  it("keeps keys the defaults do not know about", () => {
    const s = merge({ personalInfo: { pronouns: "they/them" } }) as SiteSettings & { personalInfo: { pronouns: string } };
    expect(s.personalInfo.pronouns).toBe("they/them");
  });
});
