/**
 * Matching for the command palette: case- and diacritic-insensitive, every
 * query word must match the start of a word in the item (or, more weakly,
 * sit inside one). Pure and dependency-free so it stays unit-testable and
 * adds nothing to the first load.
 */

export interface SearchItem {
  id: string;
  title: string;
  /** Extra searchable words: category, technologies, tags, aliases. */
  keywords?: string[];
}

/** "Nava PMS — Café & Co." → "nava pms cafe and co" */
export function normalizeText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9#+]+/g, " ")
    .trim();
}

const words = (text: string) => normalizeText(text).split(" ").filter(Boolean);

/**
 * Score of one item for a query; 0 means no match. An empty query matches
 * everything with score 1, so callers can keep their default order.
 */
export function scoreItem(item: SearchItem, query: string): number {
  const tokens = words(query);
  if (tokens.length === 0) return 1;

  const titleWords = words(item.title);
  const keywordWords = (item.keywords ?? []).flatMap(words);
  let score = 0;

  for (const token of tokens) {
    if (titleWords.some((w) => w.startsWith(token))) score += 10;
    else if (keywordWords.some((w) => w.startsWith(token))) score += 6;
    else if (token.length >= 2 && titleWords.some((w) => w.includes(token))) score += 3;
    else if (token.length >= 3 && keywordWords.some((w) => w.includes(token))) score += 2;
    else return 0;
  }

  const title = normalizeText(item.title);
  const phrase = tokens.join(" ");
  if (title === phrase) score += 20;
  else if (title.startsWith(phrase)) score += 8;
  return score;
}

/** Items that match, best first; ties keep the input order. */
export function searchItems<T extends SearchItem>(items: readonly T[], query: string): T[] {
  return items
    .map((item, index) => ({ item, index, score: scoreItem(item, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}
