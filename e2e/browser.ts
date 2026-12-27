import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { existsSync } from "node:fs";

export const BASE = `http://127.0.0.1:${process.env.E2E_PORT ?? 4795}`;

// Analytics, ads and local antivirus injection: never let a test run send
// events to the real GA property or depend on a third party.
const BLOCKED = /googletagmanager|google-analytics|googlesyndication|doubleclick|firebaseinstallations|kaspersky-labs/;
// Third-party noise that says nothing about the app.
const IGNORED_ERRORS = /Permissions policy violation|ERR_BLOCKED_BY_CLIENT|ERR_FAILED|status of 404/;

function chromePath(): string {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean) as string[];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error("No Chrome found: set CHROME_PATH.");
  return found;
}

export function launch(): Promise<Browser> {
  return puppeteer.launch({ executablePath: chromePath(), headless: true, args: ["--no-sandbox"] });
}

export interface TestPage {
  page: Page;
  errors: string[];
}

export async function openPage(browser: Browser, viewport = { width: 1280, height: 900 }): Promise<TestPage> {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  const errors: string[] = [];
  // Analytics starts 3 s after load; blocking its installations call above
  // makes Firebase log one bare "TypeError: Failed to fetch". That one is
  // ours, so each blocked call excuses exactly one such line.
  let blockedFetches = 0;
  page.on("pageerror", (e) => errors.push(`pageerror: ${(e as Error).message}`));
  page.on("console", (m) => {
    if (m.type() !== "error" || IGNORED_ERRORS.test(m.text())) return;
    if (m.text() === "TypeError: Failed to fetch" && blockedFetches > 0) {
      blockedFetches--;
      return;
    }
    errors.push(m.text());
  });
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    if (!BLOCKED.test(r.url())) return void r.continue();
    if (/firebaseinstallations/.test(r.url())) blockedFetches++;
    void r.abort("blockedbyclient");
  });
  return { page, errors };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls until fn returns a truthy value (or throws after timeoutMs). */
export async function until<T>(fn: () => Promise<T>, timeoutMs = 10_000): Promise<T> {
  const end = Date.now() + timeoutMs;
  let last: T;
  do {
    last = await fn();
    if (last) return last;
    await sleep(150);
  } while (Date.now() < end);
  throw new Error(`Timed out after ${timeoutMs} ms`);
}

/**
 * Clicks a selector once it can really take the click: content loading in
 * above it (lazy sections, fonts) keeps moving the page for a while after a
 * smooth scroll, and Radix blocks pointer events while a list is closing.
 */
export async function clickWhenReady(page: Page, selector: string, timeoutMs = 15_000): Promise<void> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    try {
      await page.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.click(selector);
      return;
    } catch (e) {
      if (Date.now() > end) throw e;
      await sleep(250);
    }
  }
}
