// npm test (node --test lib/*.test.mjs): Supabase's /auth/v1/user against a fake server, no network needed.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

let hits = 0;
const fake = createServer((req, res) => {
  hits++;
  const ok = req.url === "/auth/v1/user" && req.headers.authorization === "Bearer good" && req.headers.apikey === "anon";
  res.writeHead(ok ? 200 : 401, { "content-type": "application/json" });
  res.end(JSON.stringify(ok ? { id: "u1", email: "a@b.c", aud: "authenticated" } : { message: "bad jwt" }));
}).listen(0, "127.0.0.1");
await new Promise((r) => fake.once("listening", r));
after(() => fake.close());

process.env.SUPABASE_URL = `http://127.0.0.1:${fake.address().port}`;
process.env.SUPABASE_ANON_KEY = "anon";
const { userFrom } = await import("./auth.mjs");

test("a valid token gives the user", async () =>
  assert.deepEqual(await userFrom("Bearer good"), { id: "u1", email: "a@b.c" }));

test("a bad token gives null", async () => assert.equal(await userFrom("Bearer expired"), null));

test("no header gives null without asking Supabase", async () => {
  hits = 0;
  assert.equal(await userFrom(undefined), null);
  assert.equal(hits, 0);
});

test("Supabase unreachable rejects", async () => {
  process.env.SUPABASE_URL = "http://127.0.0.1:9";
  await assert.rejects(userFrom("Bearer good"));
});
