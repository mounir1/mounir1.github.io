// Serves dist/ the way GitHub Pages does: gzip for text, a directory's
// index.html, and /404.html (status 404) for unknown paths, which is what
// sends deep links through the SPA redirect.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon",
  ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json", ".pdf": "application/pdf",
};
const TEXT = new Set([".html", ".js", ".css", ".json", ".svg", ".txt", ".xml", ".webmanifest"]);

export function startStaticServer(dir, port) {
  const root = resolve(dir);
  const server = createServer(async (req, res) => {
    let file = normalize(join(root, decodeURIComponent((req.url ?? "/").split("?")[0])));
    let status = 200;
    if (!file.startsWith(root)) {
      res.writeHead(400).end();
      return;
    }
    try {
      if ((await stat(file)).isDirectory()) file = join(file, "index.html");
      await stat(file);
    } catch {
      file = join(root, "404.html");
      status = 404;
    }
    const body = await readFile(file);
    const ext = extname(file);
    const headers = { "Content-Type": TYPES[ext] ?? "application/octet-stream" };
    if (TEXT.has(ext) && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
      res.writeHead(status, { ...headers, "Content-Encoding": "gzip" }).end(gzipSync(body));
    } else {
      res.writeHead(status, headers).end(body);
    }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}
