import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser } from "puppeteer-core";
import { BASE, clickWhenReady, launch, openPage, sleep, until } from "./browser";

let browser: Browser;
beforeAll(async () => {
  browser = await launch();
});
afterAll(async () => {
  await browser?.close();
});

const head = () => ({
  title: document.title,
  canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
  description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content,
});

describe("home", () => {
  it("renders the hero with one h1, valid JSON-LD and no errors", async () => {
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await until(() => page.evaluate(() => !document.getElementById("seo-fallback")));
    const info = await page.evaluate(() => ({
      h1: [...document.querySelectorAll("h1")].map((h) => h.textContent ?? ""),
      jsonLd: document.querySelector('script[type="application/ld+json"]')?.textContent ?? "",
    }));
    expect(info.h1).toHaveLength(1);
    expect(info.h1[0]).toMatch(/Mounir/);
    const ld = JSON.parse(info.jsonLd);
    expect(ld["@graph"].map((g: { "@type": string }) => g["@type"])).toEqual(["WebSite", "ProfilePage", "Person", "ItemList"]);
    expect(await page.evaluate(head)).toMatchObject({ canonical: `https://mounir1.github.io/` });
    await sleep(500);
    expect(errors).toEqual([]);
    await page.close();
  });

  it("serves crawler text before JavaScript runs", async () => {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    const words = await page.evaluate(() => document.getElementById("seo-fallback")?.innerText.split(/\s+/).length ?? 0);
    expect(words).toBeGreaterThan(500);
    await page.close();
  });
});

describe("booking", () => {
  it("opens the call form from the hero and offers days and times", async () => {
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    const [book] = await until(() => page.$$('xpath/.//button[contains(., "book a 30-minute call")]').then((b) => (b.length ? b : null)));
    await book.evaluate((b) => (b as HTMLButtonElement).click());
    await until(() => page.$("#cf-date"), 15_000);
    expect(await page.$eval('#contact button[aria-pressed="true"]', (b) => b.textContent)).toMatch(/Book a Call/);

    await clickWhenReady(page, "#cf-date");
    const days = await until(async () => {
      const o = await page.$$('[role="option"]');
      return o.length > 0 ? o : null;
    });
    expect(days.length).toBeGreaterThan(10);
    await days[1].click();
    await clickWhenReady(page, "#cf-slot");
    const slots = await until(async () => {
      const o = await page.$$('[role="option"]');
      return o.length > 0 ? o : null;
    });
    await slots[0].click();
    await page.type("#cf-name", "E2E Test");
    await page.type("#cf-email", "e2e@example.com");
    await page.type("#cf-message", "Smoke test, not submitted.");
    // Never submit: this build talks to the production Firestore.
    expect(await page.$eval("#book button[type=submit]", (b) => (b as HTMLButtonElement).disabled)).toBe(false);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe("project pages", () => {
  it("serves a static page per project that the app then renders", async () => {
    // Status straight from the server (a service worker may answer the browser).
    expect((await fetch(`${BASE}/projects/quickkeep/`)).status).toBe(200);
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/projects/quickkeep/`, { waitUntil: "load" });
    const h1 = await until(() => page.evaluate(() => document.querySelector("main h1, article h1")?.textContent ?? ""));
    expect(h1).toMatch(/^QuickKeep/);
    expect(await page.evaluate(head)).toMatchObject({ canonical: "https://mounir1.github.io/projects/quickkeep/" });
    expect(errors).toEqual([]);
    await page.close();
  });

  it("navigates to the next project and back home with the right head tags", async () => {
    const { page } = await openPage(browser);
    await page.goto(`${BASE}/projects/quickkeep/`, { waitUntil: "load" });
    const [next] = await until(() => page.$$('xpath/.//a[contains(., "Next project")]').then((a) => (a.length ? a : null)));
    await next.click();
    await until(() =>
      page.evaluate(() => !/quickkeep/.test(document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? "quickkeep")),
    );
    const nextHead = await page.evaluate(head);
    expect(nextHead.canonical).toMatch(/\/projects\/[a-z0-9-]+\/$/);
    expect(nextHead.canonical).not.toMatch(/quickkeep/);

    const [all] = await page.$$('xpath/.//a[contains(., "All projects")]');
    await all.click();
    await until(() => page.evaluate(() => location.pathname === "/projects/"));
    await until(() =>
      page.evaluate(() => document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href === "https://mounir1.github.io/projects/"),
    );
    const indexHead = await page.evaluate(head);
    expect(indexHead.canonical).toBe("https://mounir1.github.io/projects/");
    expect(indexHead.title).toMatch(/Mounir Abderrahmani/);
    await page.close();
  });

  it("keeps the sub-page header on one row with no horizontal overflow at every width", async () => {
    for (const width of [390, 768, 1024, 1366]) {
      const { page, errors } = await openPage(browser, { width, height: 860 });
      await page.goto(`${BASE}/projects/quickkeep/`, { waitUntil: "load" });
      await until(() => page.evaluate(() => !document.getElementById("seo-fallback") && !!document.querySelector("header nav[aria-label='Page']")));
      const layout = await page.evaluate(() => {
        const header = document.querySelector("header")!;
        const items = [...header.querySelectorAll<HTMLElement>("a, button")].filter((el) => el.getBoundingClientRect().width > 0);
        const mids = items.map((el) => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2);
        return {
          headerHeight: Math.round(header.getBoundingClientRect().height),
          spread: Math.max(...mids) - Math.min(...mids),
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          visible: items.map((el) => el.getAttribute("aria-label") ?? el.textContent?.trim()),
        };
      });
      expect(layout.headerHeight, `header height at ${width}`).toBeLessThanOrEqual(66);
      expect(layout.spread, `header items off one row at ${width}`).toBeLessThan(8);
      expect(layout.overflow, `horizontal overflow at ${width}`).toBeLessThanOrEqual(0);
      expect(layout.visible).toEqual(expect.arrayContaining(["Toggle theme", "Book a call", "All projects"]));
      expect(layout.visible.some((l) => /^Search the site/.test(l ?? ""))).toBe(true);
      expect(errors).toEqual([]);
      await page.close();
    }
  });

  it("offers quick search, previous/next and related projects on a project page", async () => {
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/projects/quickkeep/`, { waitUntil: "load" });
    await until(() => page.evaluate(() => !document.getElementById("seo-fallback") && !!document.querySelector("article h1") && !!document.querySelector('nav[aria-label="Previous and next project"]')), 20_000);
    const bottom = await page.evaluate(() => ({
      h1s: document.querySelectorAll("h1").length,
      prevNext: [...document.querySelectorAll('nav[aria-label="Previous and next project"] a')].map((a) => a.getAttribute("rel")),
      related: document.querySelectorAll('section[aria-labelledby="related-projects"] a').length,
      linkedIn: document.querySelector<HTMLAnchorElement>('a[href^="https://www.linkedin.com/sharing/"]')?.href ?? "",
    }));
    expect(bottom.h1s).toBe(1);
    expect(bottom.prevNext).toEqual(["prev", "next"]);
    expect(bottom.related).toBeGreaterThanOrEqual(1);
    expect(bottom.related).toBeLessThanOrEqual(3);
    expect(decodeURIComponent(bottom.linkedIn)).toContain("https://mounir1.github.io/projects/quickkeep/");

    await page.keyboard.down("Control");
    await page.keyboard.press("k");
    await page.keyboard.up("Control");
    await until(() => page.evaluate(() => document.activeElement?.getAttribute("role") === "combobox"), 15_000);
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
    await page.close();
  });

  it("shows a noindex 404 for an unknown project", async () => {
    const { page } = await openPage(browser);
    await page.goto(`${BASE}/projects/does-not-exist/`, { waitUntil: "load" });
    const text = await until(() => page.evaluate(() => document.querySelector("h1")?.textContent ?? ""), 20_000);
    expect(text).toMatch(/does not exist/);
    expect(await page.evaluate(() => !!document.querySelector('meta[name="robots"][content="noindex"]'))).toBe(true);
    await page.close();
  });
});

describe("projects index", () => {
  it("serves /projects/ directly, filters, and opens a project", async () => {
    expect((await fetch(`${BASE}/projects/`)).status).toBe(200);
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/projects/`, { waitUntil: "load" });
    // The app replaced the static fallback with the real page (one h1).
    await until(() => page.evaluate(() => !document.getElementById("seo-fallback") && !!document.querySelector('[aria-label="Sort projects"]')), 20_000);
    expect(await page.evaluate(() => [...document.querySelectorAll("h1")].map((h) => h.textContent))).toEqual(["Projects"]);
    expect(await page.evaluate(head)).toMatchObject({ canonical: "https://mounir1.github.io/projects/" });
    const ld = JSON.parse(await page.$eval('script[type="application/ld+json"]', (s) => s.textContent ?? ""));
    expect(ld["@graph"][0]["@type"]).toBe("CollectionPage");

    const cards = () => page.$$eval("main ul > li h2 a", (as) => as.map((a) => (a as HTMLAnchorElement).pathname));
    const all = await cards();
    expect(all.length).toBeGreaterThan(10);
    await page.type('input[aria-label="Search projects"]', "QuickKeep");
    await until(() => cards().then((c) => (c.length > 0 && c.length < all.length ? c : null)));
    expect(await page.evaluate(() => location.search)).toBe("?q=QuickKeep");
    // Clicked in the page: the live Firestore snapshot can re-render the list
    // between finding a handle and clicking it.
    await until(() =>
      page.evaluate(() => {
        const a = [...document.querySelectorAll<HTMLAnchorElement>("main h2 a")].find((x) => x.textContent?.startsWith("QuickKeep"));
        a?.click();
        return location.pathname === "/projects/quickkeep/";
      }),
    );
    const h1 = await until(() => page.evaluate(() => document.querySelector("article h1")?.textContent ?? ""));
    expect(h1).toMatch(/^QuickKeep/);
    expect(await page.evaluate(head)).toMatchObject({ canonical: "https://mounir1.github.io/projects/quickkeep/" });

    // Its breadcrumb leads back to the index by client navigation.
    await until(() =>
      page.evaluate(() => {
        if (location.pathname !== "/projects/")
          [...document.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Breadcrumb"] a')].find((a) => a.textContent === "Projects")?.click();
        return location.pathname === "/projects/" && !!document.querySelector('[aria-label="Sort projects"]');
      }),
    );
    expect(await page.evaluate(head)).toMatchObject({ canonical: "https://mounir1.github.io/projects/" });
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe("blog", () => {
  it("shows a noindex 404 for an unknown post", async () => {
    const { page } = await openPage(browser);
    await page.goto(`${BASE}/blog/does-not-exist/`, { waitUntil: "load" });
    const text = await until(() => page.evaluate(() => (/does not exist/.test(document.querySelector("h1")?.textContent ?? "") ? "yes" : "")), 20_000);
    expect(text).toBe("yes");
    expect(await page.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute("content"))).toBe("noindex");
    await page.close();
  });
});

describe("admin", () => {
  it("shows the sign-in screen when signed out", async () => {
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/admin#messages`, { waitUntil: "load" });
    const text = await until(() => page.evaluate(() => (/Admin Access/.test(document.body.innerText) ? document.body.innerText : "")), 20_000);
    expect(text).toMatch(/Continue with Google/);
    expect(await page.evaluate(() => document.querySelector("h1")?.textContent)).toBe("Admin Access");
    expect(await page.evaluate(() => [...document.querySelectorAll('meta[name="robots"]')].map((m) => m.getAttribute("content")))).toEqual([
      "noindex",
    ]);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe("testimonial request page", () => {
  it("serves a noindex form, prefills the project and validates without submitting", async () => {
    const { page, errors } = await openPage(browser);
    // No status check: after the earlier tests the service worker answers navigations.
    await page.goto(`${BASE}/testimonial/?project=nava-pms`, { waitUntil: "load" });
    await until(() => page.$("#tf-name"), 20_000);
    expect(await page.evaluate(() => document.querySelector("h1")?.textContent)).toMatch(/How was working together/);
    expect(await page.evaluate(() => document.title)).toBe("Share your feedback — Mounir Abderrahmani");
    expect(await page.evaluate(() => [...document.querySelectorAll('meta[name="robots"]')].map((m) => m.getAttribute("content")))).toEqual(["noindex"]);
    expect(await page.$eval("#tf-project", (i) => (i as HTMLInputElement).value)).toBe("Nava PMS");
    // Empty submit only: this build talks to the production Firestore.
    await page.click("button[type=submit]");
    await until(() => page.evaluate(() => (/fields need attention/.test(document.body.innerText) ? true : null)));
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("tf-name");
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe("keyboard and screen readers", () => {
  it("offers a skip link first, and the mobile menu reports and closes on Escape", async () => {
    const { page } = await openPage(browser, { width: 375, height: 812 });
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await until(() => page.$('button[aria-controls="mobile-nav"]'));
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("Skip to content");
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("main");

    const toggle = 'button[aria-controls="mobile-nav"]';
    await page.click(toggle);
    expect(await page.$eval(toggle, (b) => [b.getAttribute("aria-expanded"), b.getAttribute("aria-label")])).toEqual(["true", "Close menu"]);
    await page.keyboard.press("Escape");
    await until(() => page.evaluate(() => !document.getElementById("mobile-nav")));
    expect(await page.$eval(toggle, (b) => b.getAttribute("aria-expanded"))).toBe("false");
    await page.close();
  });

  it("highlights the nav item of the section in view, after lazy sections mount", async () => {
    const { page } = await openPage(browser);
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    const current = () => page.evaluate(() => document.querySelector('nav [aria-current="location"]')?.textContent?.trim() ?? "");
    for (const [id, label] of [["projects", "Projects"], ["skills", "Skills"], ["contact", "Contact"]]) {
      // Wait for the real section (not the placeholder) before scrolling to it.
      await until(() => page.evaluate((id) => !!document.querySelector(`#${id} h2`), id), 20_000);
      await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant" }), id);
      expect(await until(() => current().then((c) => (c === label ? c : null)), 5_000)).toBe(label);
    }
    await page.close();
  });

  it("marks the active project filter and returns focus after the details dialog", async () => {
    const { page } = await openPage(browser);
    await page.goto(`${BASE}/#projects`, { waitUntil: "load" });
    const group = '#projects [aria-label="Filter by category"]';
    await until(() => page.$(`${group} button`), 20_000);
    expect(await page.$eval(`${group} [aria-pressed="true"]`, (b) => b.textContent)).toBe("All");

    const details = await until(() =>
      page.$$('xpath/.//*[@id="projects"]//button[contains(., "Details")]').then((d) => (d.length ? d : null)),
    );
    await details[0].evaluate((b) => {
      b.scrollIntoView({ block: "center" });
      (b as HTMLButtonElement).focus();
    });
    await page.keyboard.press("Enter");
    await until(() => page.$('[role="dialog"]'));
    await page.keyboard.press("Escape");
    await until(() => page.evaluate(() => !document.querySelector('[role="dialog"]')));
    await until(() => page.evaluate(() => /Details/.test(document.activeElement?.textContent ?? "")));
    await page.close();
  });

  it("validates the contact form in place: focus to the first invalid field, errors described", async () => {
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/#contact`, { waitUntil: "load" });
    await until(() => page.$("#book button[type=submit]"), 20_000);
    // Empty form: validation stops the submit before anything reaches Firestore.
    expect(await page.$eval("#book button[type=submit]", (b) => (b as HTMLButtonElement).disabled)).toBe(false);
    await clickWhenReady(page, "#book button[type=submit]");
    await until(() => page.evaluate(() => document.activeElement?.id === "cf-name"));
    const name = await page.$eval("#cf-name", (el) => ({
      invalid: el.getAttribute("aria-invalid"),
      described: document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent,
    }));
    expect(name).toEqual({ invalid: "true", described: "Enter your name." });
    expect(await page.$eval("#cf-message", (el) => el.getAttribute("aria-invalid"))).toBe("true");

    await page.type("#cf-name", "E2E Test");
    expect(await page.$eval("#cf-name", (el) => el.getAttribute("aria-invalid"))).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe("command palette", () => {
  it("opens with Ctrl+K, finds a project by name and Enter opens its page", async () => {
    const { page, errors } = await openPage(browser);
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await until(() => page.evaluate(() => !document.getElementById("seo-fallback")));
    // The palette chunk must not be part of the first load.
    expect(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => /command-palette-/.test(r.name)))).toBe(false);

    await page.keyboard.down("Control");
    await page.keyboard.press("k");
    await page.keyboard.up("Control");
    await until(() => page.evaluate(() => document.activeElement?.getAttribute("role") === "combobox"), 15_000);
    await page.keyboard.type("QuickKeep");
    const active = await until(() =>
      page.evaluate(() => {
        const id = document.activeElement?.getAttribute("aria-activedescendant");
        return id ? (document.getElementById(id)?.textContent ?? "") : "";
      }),
    );
    expect(active).toMatch(/^QuickKeep/);
    await page.keyboard.press("Enter");
    await until(() => page.evaluate(() => location.pathname === "/projects/quickkeep/"));
    // The router keeps the home page on screen while the lazy route chunk
    // loads (a transition), so wait for the project's own heading.
    const h1 = await until(
      () =>
        page.evaluate(() => {
          const t = document.querySelector("main h1, article h1")?.textContent ?? "";
          return /^QuickKeep/.test(t) ? t : "";
        }),
      15_000,
    );
    expect(h1).toMatch(/^QuickKeep/);
    expect(errors).toEqual([]);
    await page.close();
  });
});
