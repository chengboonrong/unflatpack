// Server: serves public/ and POST /api/convert on HOST (default 127.0.0.1).
// .env.local is optional; variables already set in the environment win.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
try {
  process.loadEnvFile(join(here, ".env.local"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const { handle, PROVIDER, MODELS } = await import("./lib/convert.mjs");

const ROOT = join(here, "public");
const PORT = Number(process.env.PORT) || 4318;
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY = 64 * 1024 * 1024;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(body);
}

createServer(async (req, res) => {
  try {
    await route(req, res);
  } catch {
    if (!res.headersSent) send(res, 400, '{"error":"bad"}');
    else res.destroy();
  }
}).listen(PORT, HOST, () => console.log(`http://${HOST}:${PORT}/ · AI: ${PROVIDER} · models: ${MODELS.join(", ")}`));

async function route(req, res) {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/ai") return send(res, 200, JSON.stringify({ ai: PROVIDER, models: MODELS }));
  if (url.pathname === "/api/convert") {
    if (req.method !== "POST") return send(res, 405, '{"error":"method"}');
    let size = 0;
    const chunks = [];
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) return send(res, 413, '{"error":"photos"}');
      chunks.push(c);
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(res, 400, '{"error":"photos"}');
    }
    const [status, json] = await handle(body);
    return send(res, status, JSON.stringify(json));
  }
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "", "text/plain");
  const path = normalize(join(ROOT, decodeURIComponent(url.pathname).replace(/\/$/, "/index.html")));
  if (!path.startsWith(ROOT + sep)) return send(res, 404, "Not found", "text/plain");
  try {
    send(res, 200, await readFile(path), TYPES[extname(path)] || "application/octet-stream");
  } catch {
    send(res, 404, "Not found", "text/plain");
  }
}
