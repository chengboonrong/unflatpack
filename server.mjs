// Server: serves public/ and the API (config, me, convert, checkout, Stripe webhook) on HOST (default 127.0.0.1).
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

const { handle, handleKey, PROVIDER, MODELS, KEY } = await import("./lib/convert.mjs");
const REQUIRED = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "PACKS", "PUBLIC_URL"];
const missing = REQUIRED.filter((k) => !process.env[k]);
const billing = missing.length < REQUIRED.length;
if (billing && !process.env[KEY]) missing.push(KEY);
if (billing && missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}
const { default: pg } = await import("pg");
const { default: Stripe } = await import("stripe");
const { userFrom } = await import("./lib/auth.mjs");
const { wallet } = await import("./lib/wallet.mjs");
const { payments } = await import("./lib/pay.mjs");

const DAILY_GUIDES = 20;
const pool = billing && new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
if (pool) pool.on("error", (e) => console.error(`[db] ${e.message}`)); // an idle connection dropped: log it, the pool reconnects
const w = billing && wallet(pool, DAILY_GUIDES);
const pay = billing && payments(new Stripe(process.env.STRIPE_SECRET_KEY), w);

const ROOT = join(here, "public");
const PORT = Number(process.env.PORT) || 4318;
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY = 64 * 1024 * 1024;
const MAX_CHECKOUT = 1024;
const MAX_WEBHOOK = 1024 * 1024;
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
}).listen(PORT, HOST, () => console.log(`http://${HOST}:${PORT}/ · ${billing ? `Credits: ${PROVIDER} · models: ${MODELS.join(", ")}` : "Personal API keys only"}`));

// The whole request body, or null when it is bigger than limit.
async function readBody(req, limit) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) return null;
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

const json = (res, [status, body]) => send(res, status, JSON.stringify(body));
const BUSY = [503, { error: "busy" }];
const SERVER = [500, { error: "server" }];

async function route(req, res) {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/config") {
    if (req.method !== "GET") return send(res, 405, '{"error":"method"}');
    if (!billing) return json(res, [200, { auth: null }]);
    let packs = [];
    try {
      packs = await pay.packs();
    } catch (e) {
      console.error(`[stripe] packs: ${e.message}`); // sign-in and guides still work; the page shows no packs
    }
    return json(res, [200, { ai: PROVIDER, models: MODELS, auth: { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY }, packs }]);
  }
  if (url.pathname === "/api/convert-key") {
    if (req.method !== "POST") return send(res, 405, '{"error":"method"}');
    const raw = await readBody(req, MAX_BODY);
    if (!raw) return send(res, 413, '{"error":"photos"}');
    const ac = new AbortController();
    res.on("close", () => { if (!res.writableFinished) ac.abort(); });
    return json(res, await handleKey(JSON.parse(raw.toString("utf8")), ac.signal));
  }
  if (!billing && url.pathname.startsWith("/api/")) return send(res, 404, '{"error":"disabled"}');
  if (url.pathname === "/api/me") {
    if (req.method !== "GET") return send(res, 405, '{"error":"method"}');
    let user;
    try {
      user = await userFrom(req.headers.authorization);
    } catch (e) {
      console.error(`[auth] ${e.message}`);
      return json(res, BUSY);
    }
    if (!user) return send(res, 401, '{"error":"auth"}');
    try {
      return json(res, [200, { email: user.email, credits: await w.open(user.id) }]);
    } catch (e) {
      console.error(`[me] ${user.id} · ${e.message}`);
      return json(res, SERVER);
    }
  }
  if (url.pathname === "/api/stripe") {
    if (req.method !== "POST") return send(res, 405, '{"error":"method"}');
    const raw = await readBody(req, MAX_WEBHOOK);
    if (!raw) return send(res, 413, '{"error":"big"}');
    try {
      return json(res, await pay.webhook(raw.toString("utf8"), req.headers["stripe-signature"]));
    } catch (e) {
      console.error(`[stripe] webhook failed: ${e.message}`); // 500 so Stripe retries
      return json(res, SERVER);
    }
  }
  if (url.pathname === "/api/checkout" || url.pathname === "/api/convert") {
    if (req.method !== "POST") return send(res, 405, '{"error":"method"}');
    let user;
    try {
      user = await userFrom(req.headers.authorization);
    } catch (e) {
      console.error(`[auth] ${e.message}`);
      return json(res, BUSY);
    }
    if (!user) return send(res, 401, '{"error":"auth"}');
    const convert = url.pathname === "/api/convert";
    const raw = await readBody(req, convert ? MAX_BODY : MAX_CHECKOUT);
    if (!raw) return send(res, 413, convert ? '{"error":"photos"}' : '{"error":"big"}');
    let body;
    try {
      body = JSON.parse(raw.toString("utf8"));
    } catch {
      return send(res, 400, convert ? '{"error":"photos"}' : '{"error":"pack"}');
    }
    if (convert) {
      const ac = new AbortController(); // the maker closed the page: cancel the AI call, refund the credit
      res.on("close", () => { if (!res.writableFinished) ac.abort(); });
      return json(res, await handle(body, user, w, ac.signal));
    }
    try {
      return json(res, await pay.checkout(user, body?.pack));
    } catch (e) {
      console.error(`[checkout] ${user.id} · ${e.message}`);
      return json(res, BUSY);
    }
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
