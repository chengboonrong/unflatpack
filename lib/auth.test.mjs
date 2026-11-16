// npm test (node --test lib/*.test.mjs): Supabase's /auth/v1/user against a fake server, no network needed.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

let hits = 0;
const fake = createServer((req, res) => {
  hits++;
  const auth = req.headers.authorization;
  if (auth === "Bearer boom") return res.writeHead(500).end("oops");
  const [status, json] = auth === "Bearer empty" ? [200, {}]
    : auth === "Bearer good" && req.url === "/auth/v1/user" && req.headers.apikey === "anon"
      ? [200, { id: "u1", email: "a@b.c", aud: "authenticated" }]
      : [401, { message: "bad jwt" }];
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(json));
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

test("a 200 without a user rejects, not signed in", async () =>
  await assert.rejects(userFrom("Bearer empty"), /no user/));

test("a Supabase 500 rejects", async () => await assert.rejects(userFrom("Bearer boom"), /500/));

test("Supabase unreachable rejects", async () => {
  const url = process.env.SUPABASE_URL;
  try {
    process.env.SUPABASE_URL = "http://127.0.0.1:9";
    await assert.rejects(userFrom("Bearer good"));
  } finally {
    process.env.SUPABASE_URL = url;
  }
});
