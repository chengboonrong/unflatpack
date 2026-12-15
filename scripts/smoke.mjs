// Smoke test: starts server.mjs with placeholder settings, checks the pages load and the API refuses a signed-out
// caller, then stops it. Nothing here reaches Supabase, Stripe, the database or an AI provider.
//   node scripts/smoke.mjs
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = process.env.SMOKE_PORT || "4399";
const BASE = `http://127.0.0.1:${PORT}`;
const env = {
  ...process.env,
  PORT, HOST: "127.0.0.1",
  DATABASE_URL: "postgres://smoke:smoke@127.0.0.1:1/smoke",
  SUPABASE_URL: "http://127.0.0.1:1", SUPABASE_ANON_KEY: "smoke",
  STRIPE_SECRET_KEY: "sk_test_smoke", STRIPE_WEBHOOK_SECRET: "whsec_smoke",
  PACKS: "price_smoke:1", PUBLIC_URL: BASE,
  AI_PROVIDER: "claude", ANTHROPIC_API_KEY: "smoke",
};

const CHECKS = [
  ["GET", "/", 200, "data-example"],
  ["GET", "/guide.html", 200, 'id="guide-data">null'],
  ["GET", "/example/cabinet.html", 200, 'id="guide-data">{'],
  ["GET", "/api/me", 401, '"auth"'],
  ["POST", "/api/convert", 401, '"auth"'],
  ["POST", "/api/convert-key", 400, '"key"', "{}"],
];

const server = spawn(process.execPath, [fileURLToPath(new URL("../server.mjs", import.meta.url))], { env, stdio: ["ignore", "pipe", "inherit"] });
let failed = 0;
try {
  await new Promise((ok, bad) => {
    const t = setTimeout(() => bad(new Error("server did not start in 10 s")), 10_000);
    server.on("exit", (c) => bad(new Error(`server exited with ${c}`)));
    server.stdout.on("data", (d) => { if (String(d).includes(BASE)) { clearTimeout(t); ok(); } });
  });
  for (const [method, path, want, mark, payload] of CHECKS) {
    const r = await fetch(BASE + path, { method, body: payload, signal: AbortSignal.timeout(5000) });
    const body = await r.text();
    const pass = r.status === want && body.includes(mark);
    if (!pass) failed++;
    console.log(`${pass ? "ok  " : "FAIL"} ${method} ${path} → ${r.status}${pass ? "" : ` (want ${want} with ${mark})`}`);
  }
} catch (e) {
  failed++;
  console.log(`FAIL ${e.message}`);
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
