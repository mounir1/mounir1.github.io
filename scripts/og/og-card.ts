/**
 * Social share cards (1200×630 Open Graph images), the pure half: text
 * measuring, wrapping, XML escaping and the SVG template. No I/O and no sharp
 * here, so seo-content.ts can import ogCardPath() inside Vite's config loader
 * and the layout is unit-testable. og-images.ts rasterises the SVG.
 *
 * Fonts: librsvg resolves the family list through fontconfig. CI (Ubuntu) has
 * DejaVu Sans, Windows has Segoe UI; nothing is bundled. The width model below
 * is DejaVu Sans Bold rounded up (the widest of the two), so text measured to
 * fit here also fits when rendered with either font.
 */

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_TYPE = "image/jpeg";
export const OG_FONT = "DejaVu Sans, Segoe UI, Arial, Helvetica, sans-serif";

export type OgCardKind = "home" | "project" | "post" | "page";

/** Site path of a page's card; the generator writes exactly this file under dist/. */
export function ogCardPath(kind: OgCardKind, slug = ""): string {
  if (kind === "home") return "/og/home.jpg";
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new Error(`og card: bad slug "${slug}"`);
  return kind === "post" ? `/og/blog/${slug}.jpg` : `/og/${slug}.jpg`;
}

/**
 * Advance width of one character in em, bold weight. Classes follow DejaVu
 * Sans Bold's advances, each rounded up; anything outside Latin counts as a
 * full em (CJK, Arabic, emoji), which over-estimates rather than overflows.
 */
export function charWidth(ch: string): number {
  if (ch === " ") return 0.36;
  if ("iljI.,:;!'|".includes(ch)) return 0.4;
  if ("ftr()[]/\\-".includes(ch)) return 0.52;
  if (ch === "m") return 1.08;
  if (ch === "w") return 0.95;
  if (ch === "M" || ch === "W") return 1.1;
  if (ch === "—" || ch === "…" || ch === "@" || ch === "%") return 1.02;
  if (/[a-z]/.test(ch)) return 0.73;
  if (/[A-Z&]/.test(ch)) return 0.88;
  if (/[0-9]/.test(ch)) return 0.72;
  if (ch === "–" || ch === "·") return 0.52;
  if (ch === '"' || ch === "*") return 0.58;
  const code = ch.codePointAt(0) ?? 0;
  // Remaining ASCII (+ = < > # ~ $ ? …) and accented Latin letters.
  if (code < 0x250) return 0.88;
  return 1;
}

/** Rendered width in px of `text` at `size` px, with optional letter-spacing. */
export function measureText(text: string, size: number, letterSpacing = 0): number {
  let em = 0;
  let n = 0;
  for (const ch of text) {
    em += charWidth(ch);
    n += 1;
  }
  return em * size + letterSpacing * n;
}

/** Plain text for a card: no control characters, single spaces. */
export function normalizeText(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, " ").replace(/\s+/g, " ").trim();
}

/** Escapes text for an XML text node or a double/single-quoted attribute. */
export function escapeXml(s: string): string {
  return normalizeText(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface Word {
  text: string;
  muted?: boolean;
  /**
   * Never starts a line (e.g. the dash in "Name — Subtitle"): a wrap here takes
   * the previous word along, or drops this word when that word is alone on its line.
   */
  glue?: boolean;
}

export interface Wrapped {
  lines: Word[][];
  truncated: boolean;
}

const lineWidth = (line: Word[], size: number) =>
  line.reduce((w, word, i) => w + measureText(word.text, size) + (i ? measureText(" ", size) : 0), 0);

/** Splits a word wider than the line into pieces that each fit. */
function splitLong(word: Word, size: number, maxWidth: number): Word[] {
  if (measureText(word.text, size) <= maxWidth) return [word];
  const parts: Word[] = [];
  let cur = "";
  for (const ch of word.text) {
    if (cur && measureText(cur + ch, size) > maxWidth) {
      parts.push({ ...word, text: cur });
      cur = "";
    }
    cur += ch;
  }
  if (cur) parts.push({ ...word, text: cur });
  return parts;
}

/** Shortens a line until it fits with a trailing ellipsis. */
function withEllipsis(line: Word[], size: number, maxWidth: number): Word[] {
  const out = line.map((w) => ({ ...w }));
  const fits = () => lineWidth(out, size) <= maxWidth;
  while (out.length) {
    const last = out[out.length - 1];
    if (!last.text.endsWith("…")) last.text += "…";
    if (fits()) return out;
    const chars = [...last.text.slice(0, -1)];
    if (chars.length <= 1) out.pop();
    else last.text = chars.slice(0, -1).join("").replace(/[\s—–·,:;-]+$/, "");
  }
  return [{ text: "…" }];
}

/**
 * Greedy word wrap under the width model. Never returns more than maxLines;
 * if the text does not fit, the last line ends in "…" and truncated is true.
 */
export function wrapWords(words: Word[], size: number, maxWidth: number, maxLines: number): Wrapped {
  const pieces = words.filter((w) => w.text).flatMap((w) => splitLong(w, size, maxWidth));
  const lines: Word[][] = [];
  let cur: Word[] = [];
  for (const w of pieces) {
    if (cur.length && lineWidth([...cur, w], size) > maxWidth) {
      const prev = cur[cur.length - 1];
      const carry = w.glue && cur.length > 1 && lineWidth([prev, w], size) <= maxWidth ? cur.pop() : undefined;
      lines.push(cur);
      cur = carry ? [carry] : [];
      if (w.glue && !carry) continue;
    }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  if (lines.length <= maxLines) return { lines, truncated: false };
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = withEllipsis(kept[maxLines - 1], size, maxWidth);
  return { lines: kept, truncated: true };
}

/** One line of text, cut with "…" if wider than maxWidth. */
export function fitLine(text: string, size: number, maxWidth: number, letterSpacing = 0): string {
  const clean = normalizeText(text);
  if (measureText(clean, size, letterSpacing) <= maxWidth) return clean;
  const chars = [...clean];
  while (chars.length && measureText(chars.join("") + "…", size, letterSpacing) > maxWidth) chars.pop();
  return chars.join("").replace(/[\s—–·,:;-]+$/, "") + "…";
}

/** "Nava PMS — Hospitality …": the name stays bright, the part after the dash is muted. */
export function titleWords(title: string): Word[] {
  const clean = normalizeText(title);
  const m = /^(.+?)\s+([—–])\s+(.+)$/.exec(clean);
  const split = (s: string, muted: boolean) => s.split(" ").filter(Boolean).map((text) => ({ text, muted }));
  if (!m) return split(clean, false);
  return [...split(m[1], false), { text: m[2], muted: true, glue: true }, ...split(m[3], true)];
}

/** "A · B · C" cut to whole items that fit; a single item falls back to fitLine. */
export function fitItems(text: string, size: number, maxWidth: number, sep = " · "): string {
  const items = normalizeText(text).split(sep).filter(Boolean);
  let out = items[0] ?? "";
  for (const item of items.slice(1)) {
    if (measureText(out + sep + item, size) > maxWidth) break;
    out += sep + item;
  }
  return fitLine(out, size, maxWidth);
}

export const TITLE_SIZES = [72, 64, 56, 48] as const;
export const TITLE_MAX_LINES = 3;
const PAD = 80;
const CONTENT_W = OG_WIDTH - PAD * 2;

/** Largest title size whose wrap fits in three lines; the smallest one truncates. */
export function layoutTitle(title: string, maxWidth = CONTENT_W): Wrapped & { size: number } {
  const words = titleWords(title);
  for (const size of TITLE_SIZES) {
    const w = wrapWords(words, size, maxWidth, TITLE_MAX_LINES);
    if (!w.truncated) return { ...w, size };
  }
  const size = TITLE_SIZES[TITLE_SIZES.length - 1];
  return { ...wrapWords(words, size, maxWidth, TITLE_MAX_LINES), size };
}

export interface CardContent {
  /** Small caps line above the title, e.g. "Project · E-commerce". */
  label: string;
  title: string;
  /** Line under the title: stack, tags or a summary. */
  kicker: string;
  /** Footer text, usually the page URL without the scheme. */
  footer: string;
  siteName: string;
  /** Logo as a raster data URI with its pixel size (already resized to fit). */
  logo?: { href: string; width: number; height: number };
}

const C = {
  bg: "#0a0f1d",
  sky: "#2badee",
  violet: "#8b5cf6",
  text: "#f8fafc",
  muted: "#9fb0c8",
  faint: "#7c8ba1",
};

/** The card as an SVG document. Every piece of text is escaped and measured to fit. */
export function renderCardSvg(c: CardContent): string {
  const t = layoutTitle(c.title);
  const lh = Math.round(t.size * 1.14);
  const labelSize = 22;
  const labelSpacing = 3;
  const kickerSize = 28;
  const label = fitLine(c.label.toUpperCase(), labelSize, CONTENT_W, labelSpacing);
  const kicker = fitItems(c.kicker, kickerSize, CONTENT_W);
  const footer = fitLine(c.footer, 22, CONTENT_W - 120);

  // Logo tile top right; the site name shares the header row and stops short of it.
  const tilePad = 18;
  const tile = c.logo && { w: c.logo.width + tilePad * 2, h: c.logo.height + tilePad * 2 };
  const nameMax = CONTENT_W - 76 - (tile ? tile.w + 24 : 0);
  const name = fitLine(c.siteName, 30, nameMax);

  // Label, title and kicker are centred as one block between header and footer.
  const blockH = labelSize + 30 + lh * t.lines.length + (kicker ? 26 + kickerSize : 0);
  const top = Math.max(170, Math.round(160 + (380 - blockH) / 2));
  const labelY = top + labelSize;
  const titleY0 = labelY + 30 + Math.round(t.size * 0.92);
  const kickerY = labelY + 30 + lh * t.lines.length + 26 + Math.round(kickerSize * 0.6);

  const titleLines = t.lines
    .map((line, i) => {
      const spans: string[] = [];
      line.forEach((w, j) => {
        const text = escapeXml(w.text) + (j < line.length - 1 ? " " : "");
        const sameAsPrev = j > 0 && !!line[j - 1].muted === !!w.muted;
        if (sameAsPrev) spans[spans.length - 1] = spans[spans.length - 1].replace(/<\/tspan>$/, () => `${text}</tspan>`);
        else spans.push(`<tspan${w.muted ? ` fill="${C.muted}" font-weight="600"` : ""}>${text}</tspan>`);
      });
      return `<text x="${PAD}" y="${titleY0 + i * lh}" font-size="${t.size}" font-weight="700" fill="${C.text}" xml:space="preserve">${spans.join("")}</text>`;
    })
    .join("\n  ");

  const logo =
    c.logo && tile
      ? `<rect x="${OG_WIDTH - PAD - tile.w}" y="62" width="${tile.w}" height="${tile.h}" rx="18" fill="#ffffff" fill-opacity="0.96"/>
  <image x="${OG_WIDTH - PAD - tile.w + tilePad}" y="${62 + tilePad}" width="${c.logo.width}" height="${c.logo.height}" href="${c.logo.href}"/>`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}" font-family="${OG_FONT}">
  <defs>
    <radialGradient id="glowA" cx="1080" cy="40" r="760" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.sky}" stop-opacity="0.34"/>
      <stop offset="1" stop-color="${C.sky}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowB" cx="60" cy="640" r="680" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.violet}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${C.violet}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.violet}"/>
      <stop offset="1" stop-color="#3b82f6"/>
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.violet}"/>
      <stop offset="1" stop-color="${C.sky}"/>
    </linearGradient>
  </defs>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="${C.bg}"/>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#glowA)"/>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#glowB)"/>
  <g transform="translate(${PAD} 74) scale(1.75)">
    <circle cx="16" cy="16" r="15" fill="url(#brand)"/>
    <path d="M8 22V10h3l4 7.5 4-7.5h3v12h-2.5V14.5L14 20h-1L9.5 14.5V22H8z" fill="#fff"/>
  </g>
  <text x="${PAD + 76}" y="113" font-size="30" font-weight="700" fill="${C.text}">${escapeXml(name)}</text>
  ${logo}
  <text x="${PAD}" y="${labelY}" font-size="${labelSize}" font-weight="700" letter-spacing="${labelSpacing}" fill="${C.sky}">${escapeXml(label)}</text>
  ${titleLines}
  ${kicker ? `<text x="${PAD}" y="${kickerY}" font-size="${kickerSize}" fill="${C.muted}">${escapeXml(kicker)}</text>` : ""}
  <text x="${PAD}" y="572" font-size="22" fill="${C.faint}">${escapeXml(footer)}</text>
  <rect x="0" y="${OG_HEIGHT - 10}" width="${OG_WIDTH}" height="10" fill="url(#bar)"/>
</svg>`;
}
