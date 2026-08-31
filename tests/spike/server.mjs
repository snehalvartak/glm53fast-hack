import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const ROOT = process.cwd();
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

export function serve(port = 8123) {
  const server = http.createServer(async (req, res) => {
    try {
      let url = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (url.endsWith("/")) url += "index.html";
      const path = normalize(join(ROOT, url));
      if (!path.startsWith(ROOT)) throw new Error("traversal");
      const data = await readFile(path);
      res.writeHead(200, {
        "Content-Type": MIME[extname(path)] || "application/octet-stream",
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "credentialless",
        "Cache-Control": "no-store",
      });
      res.end(data);
    } catch {
      res.writeHead(404); res.end("nf");
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

export async function serveAny(basePort = 8123, tries = 10) {
  for (let p = basePort; p < basePort + tries; p++) {
    try { return { server: await serve(p), port: p }; } catch {}
  }
  throw new Error("no free port");
}
