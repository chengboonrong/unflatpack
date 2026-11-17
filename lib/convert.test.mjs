// npm test (node --test lib/*.test.mjs): the OpenAI path against a fake server, no key or network needed.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { SCENE_SCHEMA } from "./scene-schema.mjs";

let reply = () => [200, {}];
let seen;
const fake = createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  seen = { path: req.url, body: JSON.parse(body) };
  const [status, json] = await reply();
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(json));
}).listen(0, "127.0.0.1");
await new Promise((r) => fake.once("listening", r));
after(() => fake.close());

process.env.AI_PROVIDER = "openai";
process.env.OPENAI_API_KEY = "test";
process.env.OPENAI_BASE_URL = `http://127.0.0.1:${fake.address().port}/v1`;
process.env.OPENAI_MODELS = "gpt-6-astra, gpt-6.1-sol";
const { convert, handle, MODELS, PROVIDER, Fail } = await import("./convert.mjs");

const photo = { width: 1200, height: 1600, data: "/9j/AAAA" };
const guide = { is_manual: true, title: { zh: "柜", en: "cabinet" }, parts: [], tools: [], warnings: [], steps: [], notes: [] };
const answer = (status, content) => [200, {
  id: "resp_1", object: "response", status, model: "gpt-6-astra",
  output: [{ type: "message", role: "assistant", content }],
  usage: { input_tokens: 10, output_tokens: 20 },
}];

test("sends the photos at original size with the strict schema", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(guide) }]);
  const out = await convert([photo]);
  assert.equal(PROVIDER, "openai");
  assert.deepEqual(out.guide, guide);
  assert.equal(out.usage.output_tokens, 20);
  assert.equal(seen.path, "/v1/responses");
  const b = seen.body;
  assert.equal(b.model, "gpt-6-astra");
  assert.equal(b.text.format.type, "json_schema");
  assert.equal(b.text.format.strict, true);
  assert.deepEqual(b.text.format.schema, SCENE_SCHEMA);
  assert.match(b.instructions, /assembly manual/);
  assert.equal(b.store, false);
  const img = b.input[0].content.find((c) => c.type === "input_image");
  assert.equal(img.detail, "original");
  assert.equal(img.image_url, "data:image/jpeg;base64,/9j/AAAA");
  assert.match(b.input[0].content[0].text, /Photo 1: 1200×1600 px/);
});

let credits, refs;
const fakeWallet = {
  spend: async (u, ref) => { if (credits < 1) throw new Error("no_credits"); credits--; refs.push(ref); return credits; },
  grant: async (u, d, reason, ref) => { credits += d; refs.push(ref); return credits; },
};
const user = { id: "u1", email: "a@b.c" };
beforeEach(() => { credits = 1; refs = []; seen = undefined; });

console.log = () => {}; // handle logs each guide; keep the test output clean
// handle also logs failures with console.error; quiet those where a test expects one.
async function quietly(fn) {
  const log = console.error;
  console.error = () => {};
  try { return await fn(); } finally { console.error = log; }
}

const manual = JSON.parse(readFileSync(new URL("./fixtures/mini-scene.json", import.meta.url)));
const checked = { ...manual, steps: manual.steps.map((s, i) => ({ ...s, n: i + 1 })) };

test("makers get the first listed model unless they pick another listed one", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(manual) }]);
  assert.deepEqual(MODELS, ["gpt-6-astra", "gpt-6.1-sol"]);
  credits = 2;
  assert.equal((await handle({ photos: [photo] }, user, fakeWallet))[0], 200);
  assert.equal(seen.body.model, "gpt-6-astra");
  assert.equal((await handle({ photos: [photo], model: "gpt-6.1-sol" }, user, fakeWallet))[0], 200);
  assert.equal(seen.body.model, "gpt-6.1-sol");
});

test("an unlisted model is refused before any AI call", async () => {
  await assert.rejects(convert([photo], "gpt-6-astra-pro"), (e) => e instanceof Fail && e.code === "model");
  assert.equal(seen, undefined);
});

test("not signed in: refused, nothing spent", async () => {
  assert.deepEqual(await handle({ photos: [photo] }, null, fakeWallet), [401, { error: "auth" }]);
  assert.deepEqual(refs, []);
});

test("a guide takes one credit and reports the balance", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(manual) }]);
  assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [200, { guide: checked, credits: 0 }]);
  assert.match(refs[0], /^spend:/);
});

test("a scene that fails the check gives the credit back and logs why", async () => {
  const bad = structuredClone(manual);
  bad.steps[1].moves[0].shape = "no_such_shape";
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(bad) }]);
  const lines = [];
  const log = console.log;
  console.log = (l) => lines.push(l);
  try {
    assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [502, { error: "failed" }]);
  } finally { console.log = log; }
  assert.deepEqual(refs, [refs[0], refs[0].replace("spend:", "refund:")]);
  assert.equal(credits, 1);
  assert.ok(lines.some((l) => /scene rejected: .*out 20/.test(l)), lines.join("\n"));
});

test("a scene the check throws on is handled like a rejection", async () => {
  const bad = { ...manual, shapes: [null] };
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(bad) }]);
  const lines = [];
  const log = console.log;
  console.log = (l) => lines.push(l);
  try {
    assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [502, { error: "failed" }]);
  } finally { console.log = log; }
  assert.equal(credits, 1);
  assert.ok(lines.some((l) => /scene rejected: .*out 20/.test(l)), lines.join("\n"));
});

test("a failed AI call gives the credit back", async () => {
  reply = () => [429, { error: { message: "slow down", type: "rate_limit" } }];
  assert.deepEqual(await quietly(() => handle({ photos: [photo] }, user, fakeWallet)), [503, { error: "busy" }]);
  assert.equal(refs[1], refs[0].replace("spend:", "refund:"));
  assert.equal(credits, 1);
});

test("a failed refund is logged and the original error still returned", async () => {
  reply = () => [429, { error: { message: "slow down", type: "rate_limit" } }];
  const lines = [];
  const log = console.error;
  console.error = (l) => lines.push(l);
  try {
    const broken = { ...fakeWallet, grant: async () => { throw new Error("db down"); } };
    assert.deepEqual(await handle({ photos: [photo] }, user, broken), [503, { error: "busy" }]);
  } finally { console.error = log; }
  assert.ok(lines.some((l) => l === `refund failed ${refs[0].replace("spend:", "refund:")}: db down`));
});

test("a failed spend is logged with its ref", async () => {
  const lines = [];
  const log = console.error;
  console.error = (l) => lines.push(l);
  try {
    const broken = { ...fakeWallet, spend: async () => { throw new Error("db down"); } };
    assert.deepEqual(await handle({ photos: [photo] }, user, broken), [500, { error: "server" }]);
  } finally { console.error = log; }
  assert.match(lines[0], /^\[convert\] u1 · spend:[\w-]+ failed: db down$/);
});

test("the maker leaving mid-guide cancels the AI call and gives the credit back", async () => {
  const ac = new AbortController();
  // The request has reached the AI; the maker closes the tab before it answers.
  reply = () => { ac.abort(); return new Promise((r) => setTimeout(() => r(answer("completed", [{ type: "output_text", text: JSON.stringify(manual) }])), 200)); };
  const t = Date.now();
  assert.deepEqual(await quietly(() => handle({ photos: [photo] }, user, fakeWallet, ac.signal)), [500, { error: "failed" }]);
  assert.ok(Date.now() - t < 200, "handle returned before the AI answered");
  assert.deepEqual(refs, [refs[0], refs[0].replace("spend:", "refund:")]);
  assert.equal(credits, 1);
});

test("the maker gone by the time the guide is back gets the credit back", async () => {
  const ac = new AbortController();
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(manual) }]);
  // handle logs each finished guide right after the AI answers: leave at that moment.
  console.log = () => ac.abort();
  try {
    assert.deepEqual(await quietly(() => handle({ photos: [photo] }, user, fakeWallet, ac.signal)), [500, { error: "failed" }]);
  } finally { console.log = () => {}; }
  assert.deepEqual(refs, [refs[0], refs[0].replace("spend:", "refund:")]);
  assert.equal(credits, 1);
});

test("photos that aren't a manual give the credit back and no guide", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify({ ...guide, is_manual: false }) }]);
  assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [422, { error: "not_manual" }]);
  assert.deepEqual(refs, [refs[0], refs[0].replace("spend:", "refund:")]);
  assert.equal(credits, 1);
});

test("no credits: 402 and no AI call", async () => {
  credits = 0;
  assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [402, { error: "credits" }]);
  assert.equal(seen, undefined);
});

test("the daily limit is 429 and an unknown wallet error is 500", async () => {
  const failing = (m) => ({ ...fakeWallet, spend: async () => { throw new Error(m); } });
  assert.deepEqual(await handle({ photos: [photo] }, user, failing("daily_limit")), [429, { error: "limit" }]);
  assert.deepEqual(await quietly(() => handle({ photos: [photo] }, user, failing("boom"))), [500, { error: "server" }]);
  assert.equal(seen, undefined);
});

test("bad photos and unlisted models cost nothing", async () => {
  assert.deepEqual(await handle({ photos: [] }, user, fakeWallet), [400, { error: "photos" }]);
  assert.deepEqual(await handle({ photos: [photo], model: "gpt-6-astra-pro" }, user, fakeWallet), [400, { error: "model" }]);
  assert.deepEqual(await handle({ photos: [photo], model: ["gpt-6-astra"] }, user, fakeWallet), [400, { error: "model" }]);
  assert.deepEqual(refs, []);
  assert.equal(seen, undefined);
});

test("a refusal becomes declined", async () => {
  reply = () => answer("completed", [{ type: "refusal", refusal: "no" }]);
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "declined");
});

test("a content-filter cut-off becomes declined", async () => {
  reply = () => [200, { ...answer("incomplete", [])[1], incomplete_details: { reason: "content_filter" } }];
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "declined");
});

test("a rejected key becomes server, keeping the cause for the log", async () => {
  reply = () => [401, { error: { message: "Incorrect API key provided: sk-test", type: "invalid_request_error" } }];
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "server" && e.cause?.status === 401);
});

test("an exhausted quota becomes server, not busy", async () => {
  reply = () => [429, { error: { message: "quota", type: "insufficient_quota", code: "insufficient_quota" } }];
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "server");
});

test("cut-off output becomes failed", async () => {
  reply = () => answer("incomplete", [{ type: "output_text", text: "{" }]);
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "failed");
});

test("output that isn't valid JSON is a refunded 502 and its text is never logged", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: '{"a": zebra-unicorn-secret}' }]);
  const lines = [];
  const [log, err] = [console.log, console.error];
  console.log = console.error = (...a) => lines.push(a.join(" "));
  let r;
  try { r = await handle({ photos: [photo] }, user, fakeWallet); } finally { console.log = log; console.error = err; }
  assert.deepEqual(r, [502, { error: "failed" }]);
  assert.equal(credits, 1);
  assert.match(lines.join("\n"), /answer is not valid JSON/);
  assert.ok(!lines.join("\n").includes("zebra"), lines.join("\n"));
});

test("rate limit becomes busy", async () => {
  reply = () => [429, { error: { message: "slow down", type: "rate_limit" } }];
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "busy");
});
