#!/usr/bin/env node
/**
 * Link health check for what visitors actually see: every http(s) URL in the
 * live Firestore projects, experiences and links collections (public REST
 * read, no credentials). Exit 1 if any link is broken, so the weekly
 * workflow (.github/workflows/link-check.yml) fails and GitHub emails the
 * owner. Redirects to another host are reported as warnings: they usually
 * mean a product moved (ogent.hotech.systems → ogent.hotech.app).
 *
 *   node scripts/check-links.mjs            # table on stdout
 *   GITHUB_STEP_SUMMARY=... node ...        # also writes a Markdown summary
 */
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT = "mounircvapp";
const COLLECTIONS = ["projects", "experiences", "links"];
const URL_FIELDS = /^(liveUrl|githubUrl|demoUrl|caseStudyUrl|companyUrl|url|href|link)$/;
// Sites that refuse automated requests outright; a failure there says nothing.
const UNCHECKABLE = [/(^|\.)linkedin\.com$/, /(^|\.)x\.com$/, /(^|\.)twitter\.com$/];
const TIMEOUT_MS = 20_000;
const UA = "Mozilla/5.0 (compatible; portfolio-link-check/1.0; +https://mounir1.github.io)";

export function fromValue(v) {
  if (v == null) return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, fromValue(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(fromValue);
  return undefined;
}

/** [{ url, where }] for every URL field in a document, nested maps included. */
export function collectUrls(doc, where, out = []) {
  for (const [k, v] of Object.entries(doc)) {
    if (typeof v === "string" && URL_FIELDS.test(k) && /^https?:\/\//.test(v)) out.push({ url: v, where: `${where}.${k}` });
    else if (v && typeof v === "object" && !Array.isArray(v)) collectUrls(v, `${where}.${k}`, out);
  }
  return out;
}

async function fetchCollection(name) {
  const docs = [];
  let pageToken = "";
  do {
    const u = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${name}?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ""}`;
    const res = await fetch(u);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    const j = await res.json();
    for (const d of j.documents ?? []) {
      const data = fromValue({ mapValue: { fields: d.fields } });
      if (data.disabled === true || data.enabled === false) continue; // hidden from visitors
      docs.push({ label: data.title || data.name || data.label || d.name.split("/").pop(), data });
    }
    pageToken = j.nextPageToken ?? "";
  } while (pageToken);
  return docs;
}

async function probe(url) {
  const host = new URL(url).hostname;
  if (UNCHECKABLE.some((re) => re.test(host))) return { status: "skipped" };
  for (const method of ["HEAD", "GET"]) {
    try {
      const res = await fetch(url, { method, redirect: "follow", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      // Many servers answer HEAD with 403/405/404 but serve GET fine.
      if (method === "HEAD" && res.status >= 400) continue;
      const finalHost = new URL(res.url).hostname;
      if (res.status >= 400) return { status: "broken", code: res.status };
      if (finalHost.replace(/^www\./, "") !== host.replace(/^www\./, "")) return { status: "moved", code: res.status, to: res.url };
      return { status: "ok", code: res.status };
    } catch (e) {
      if (method === "GET") return { status: "broken", code: e.name === "TimeoutError" ? "timeout" : e.cause?.code || e.message };
    }
  }
  return { status: "broken", code: "unknown" };
}

async function main() {
  const entries = [];
  for (const name of COLLECTIONS) {
    for (const { label, data } of await fetchCollection(name)) collectUrls(data, `${name}/${label}`, entries);
  }
  const unique = [...new Map(entries.map((e) => [e.url, e])).values()];
  const results = [];
  // Small pool: polite to the hosts, still quick.
  for (let i = 0; i < unique.length; i += 6) {
    const batch = unique.slice(i, i + 6);
    results.push(...(await Promise.all(batch.map(async (e) => ({ ...e, ...(await probe(e.url)) })))));
  }
  const order = { broken: 0, moved: 1, ok: 2, skipped: 3 };
  results.sort((a, b) => order[a.status] - order[b.status]);

  const icon = { broken: "❌", moved: "↪️", ok: "✅", skipped: "⏭️" };
  for (const r of results) console.log(`${icon[r.status]} ${String(r.code ?? "").padEnd(8)} ${r.url}${r.to ? ` → ${r.to}` : ""}   (${r.where})`);
  const count = (s) => results.filter((r) => r.status === s).length;
  const line = `${results.length} links: ${count("ok")} ok, ${count("moved")} moved, ${count("broken")} broken, ${count("skipped")} not checkable`;
  console.log(`\n${line}`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results
      .filter((r) => r.status !== "ok")
      .map((r) => `| ${icon[r.status]} ${r.status} | ${r.code ?? ""} | ${r.url}${r.to ? ` → ${r.to}` : ""} | ${r.where} |`);
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Link health\n\n${line}\n\n${rows.length ? `| Status | Code | URL | Where |\n|---|---|---|---|\n${rows.join("\n")}\n` : "All links healthy.\n"}\nFix broken links in Admin → Projects/Links, or in src/data and run the sync.\n`,
    );
  }
  process.exit(count("broken") > 0 ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((e) => {
    console.error(e);
    process.exit(2);
  });
}
