#!/usr/bin/env node
/**
 * Headless accessibility audit of the built site (dist/), no extra dependencies.
 *
 *   node scripts/a11y-audit.mjs [--port 4813] [--paths /,/projects/akeneo-pim/] [--width 375] [--json]
 *   (Git Bash: prefix MSYS_NO_PATHCONV=1 so the paths are not rewritten.)
 *
 * For each path, in the dark (default) and light theme, it reports:
 *   - text whose colour contrast is below WCAG AA (4.5:1, or 3:1 for large text)
 *   - links/buttons/inputs without an accessible name
 *   - interactive targets smaller than 24×24 CSS px (WCAG 2.2 SC 2.5.8; inline links in text are exempt)
 *   - images without an alt attribute, and skipped heading levels
 *   - focusable elements that show no visible change when focused by keyboard
 * Exit code 1 when anything is found. Gradient (background-clip:text) text and
 * text over images are skipped: their contrast cannot be computed from styles.
 */
import puppeteer from "puppeteer-core";
import { existsSync } from "node:fs";
import { startStaticServer } from "../e2e/static-server.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const PORT = Number(arg("port", 4813));
const PATHS = arg("paths", "/").split(",");
const WIDTH = Number(arg("width", 1280));
const JSON_OUT = process.argv.includes("--json");
const CHROME = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"]
  .filter(Boolean)
  .find((p) => existsSync(p));
const BLOCKED = /googletagmanager|google-analytics|googlesyndication|doubleclick|firebaseinstallations|kaspersky-labs/;

if (!existsSync("dist/index.html")) {
  console.error("Run `npx vite build` first.");
  process.exit(2);
}

/** Runs in the page. Returns a list of findings. */
function auditInPage() {
  const out = [];
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  };
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const blend = (top, bottom) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.1;
  };
  const desc = (el) => {
    const t = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ");
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" ? el.className.split(" ").slice(0, 4).join(".") : "";
    return `${el.tagName.toLowerCase()}${id}${cls ? "." + cls : ""} "${t.slice(0, 50)}"`;
  };
  const hidden = (el) => el.closest('[aria-hidden="true"], .sr-only, [inert]');

  // Background behind an element, compositing translucent layers up the tree.
  const backgroundOf = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== "none" && !/gradient/.test(s.backgroundImage)) return null; // image
      const c = parse(s.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
    }
    let base = [255, 255, 255, 1];
    if (!layers.length || layers[layers.length - 1][3] < 1) {
      base = parse(getComputedStyle(document.body).backgroundColor) || base;
    }
    return layers.reverse().reduce((acc, l) => blend(l, acc), base);
  };

  // 1. Contrast of text
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || hidden(el) || !visible(el)) continue;
    seen.add(el);
    const s = getComputedStyle(el);
    if (s.webkitTextFillColor === "rgba(0, 0, 0, 0)" || s.color === "rgba(0, 0, 0, 0)") continue; // gradient text
    if (el.closest("svg, [role=progressbar]")) continue;
    if (el.closest("button:disabled, input:disabled, [aria-disabled=true]")) continue; // exempt
    const fg0 = parse(s.color);
    const bg = backgroundOf(el);
    if (!fg0 || !bg) continue;
    let opacity = 1;
    for (let n = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
    const fg = blend([fg0[0], fg0[1], fg0[2], fg0[3] * opacity], bg);
    const size = parseFloat(s.fontSize);
    const bold = Number(s.fontWeight) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    if (r < need) out.push({ kind: "contrast", ratio: Math.round(r * 100) / 100, need, el: desc(el), color: s.color });
  }

  // Placeholder contrast
  for (const el of document.querySelectorAll("input[placeholder], textarea[placeholder]")) {
    if (hidden(el) || !visible(el)) continue;
    const c = parse(getComputedStyle(el, "::placeholder").color);
    const bg = backgroundOf(el);
    if (c && bg) {
      const r = ratio(blend(c, bg), bg);
      if (r < 4.5) out.push({ kind: "placeholder-contrast", ratio: Math.round(r * 100) / 100, need: 4.5, el: desc(el) });
    }
  }

  // 2. Names and target sizes
  const interactive = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=combobox], [role=tab], [role=switch], [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !hidden(el) && visible(el),
  );
  const rects = interactive.map((el) => el.getBoundingClientRect());
  // SC 2.5.8 spacing exception: an undersized target passes when a 24 px circle
  // centred on it does not intersect another target (or its circle).
  const crowded = (i) => {
    const a = rects[i];
    const cx = a.left + a.width / 2;
    const cy = a.top + a.height / 2;
    return rects.some((b, j) => {
      if (j === i || interactive[j].contains(interactive[i]) || interactive[i].contains(interactive[j])) return false;
      const dx = Math.max(b.left - cx, 0, cx - b.right);
      const dy = Math.max(b.top - cy, 0, cy - b.bottom);
      const small = b.width < 24 || b.height < 24;
      return Math.hypot(dx, dy) < (small ? 24 : 12);
    });
  };
  for (const [i, el] of interactive.entries()) {
    if (hidden(el) || !visible(el)) continue;
    const labelled =
      el.getAttribute("aria-label") ||
      (el.getAttribute("aria-labelledby") || "").split(" ").some((id) => document.getElementById(id)?.textContent.trim()) ||
      (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) ||
      el.closest("label") ||
      el.getAttribute("title") ||
      (el.innerText || "").trim() ||
      el.querySelector("img[alt]:not([alt=''])") ||
      el.querySelector("svg title");
    if (!labelled) out.push({ kind: "no-name", el: desc(el) });

    const r = el.getBoundingClientRect();
    const inlineLink = el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement && /\S/.test(el.parentElement.textContent.replace(el.textContent, ""));
    if (!inlineLink && (r.width < 24 || r.height < 24) && crowded(i)) {
      out.push({ kind: "target-size", size: `${Math.round(r.width)}×${Math.round(r.height)}`, el: desc(el) });
    }
  }

  // 3. Images and headings
  for (const img of document.querySelectorAll("img")) {
    if (!img.hasAttribute("alt") && !hidden(img)) out.push({ kind: "img-alt", el: img.src.split("/").pop() });
  }
  let last = 0;
  for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    if (hidden(h) || !visible(h)) continue;
    const level = Number(h.tagName[1]);
    if (last && level > last + 1) out.push({ kind: "heading-skip", from: last, to: level, el: desc(h) });
    last = level;
  }
  const h1s = [...document.querySelectorAll("h1")].filter((h) => !hidden(h) && visible(h)).length;
  if (h1s !== 1) out.push({ kind: "h1-count", count: h1s });
  if (!document.querySelector("main")) out.push({ kind: "no-main" });
  return out;
}

async function focusAudit(page) {
  const out = [];
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.activeElement?.blur?.();
  });
  const seen = new Set();
  for (let i = 0; i < 160; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const key = el.outerHTML.slice(0, 200);
      const s = getComputedStyle(el);
      const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
      const t = (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 50);
      return { key, ring, el: `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${t}"` };
    });
    if (!r || seen.has(r.key)) {
      if (r && seen.has(r.key)) break;
      continue;
    }
    seen.add(r.key);
    if (!r.ring) out.push({ kind: "no-focus-ring", el: r.el });
  }
  return out;
}

const server = await startStaticServer("dist", PORT);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const report = [];
try {
  for (const theme of ["dark", "light"]) {
    for (const path of PATHS) {
      const page = await browser.newPage();
      await page.setViewport({ width: WIDTH, height: 900 });
      await page.setRequestInterception(true);
      page.on("request", (r) => (BLOCKED.test(r.url()) ? r.abort("blockedbyclient") : r.continue()));
      await page.evaluateOnNewDocument((t) => {
        localStorage.setItem("theme", t);
        // Animations off: reveal-on-scroll content must be measured at full opacity.
        matchMedia = ((orig) => (q) => (/prefers-reduced-motion/.test(q) ? { ...orig.call(window, q), matches: true, media: q } : orig.call(window, q)))(window.matchMedia);
      }, theme);
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle2", timeout: 60_000 });
      // Scroll through so lazy sections mount, then settle.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 150));
        }
        window.scrollTo(0, 0);
      });
      await new Promise((r) => setTimeout(r, 1500));
      await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}.reveal,.reveal-left,.reveal-right,.reveal-scale{opacity:1!important;transform:none!important}" });
      const findings = [...(await page.evaluate(auditInPage)), ...(await focusAudit(page))];
      report.push({ theme, path, findings });
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

let total = 0;
for (const { theme, path, findings } of report) {
  total += findings.length;
  if (JSON_OUT) continue;
  console.log(`\n== ${path} (${theme}) — ${findings.length} finding(s)`);
  for (const f of findings) console.log(" ", JSON.stringify(f));
}
if (JSON_OUT) console.log(JSON.stringify(report, null, 2));
console.log(`\nTotal: ${total}`);
process.exit(total ? 1 : 0);
