// npm test (node --test lib/*.test.mjs): the OpenAI path against a fake server, no key or network needed.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

let reply = () => [200, {}];
let seen;
const fake = createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  seen = { path: req.url, body: JSON.parse(body) };
  const [status, json] = reply();
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(json));
}).listen(0, "127.0.0.1");
await new Promise((r) => fake.once("listening", r));
after(() => fake.close());

process.env.AI_PROVIDER = "openai";
process.env.OPENAI_API_KEY = "test";
process.env.OPENAI_BASE_URL = `http://127.0.0.1:${fake.address().port}/v1`;
process.env.OPENAI_MODELS = "gpt-6-astra, gpt-6.1-sol";
process.env.ACCESS_CODES = "tester:ABC-123";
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
  assert.ok(b.text.format.schema.required.includes("steps"));
  assert.match(b.instructions, /assembly manual/);
  assert.equal(b.store, false);
  const img = b.input[0].content.find((c) => c.type === "input_image");
  assert.equal(img.detail, "original");
  assert.equal(img.image_url, "data:image/jpeg;base64,/9j/AAAA");
  assert.match(b.input[0].content[0].text, /Photo 1: 1200×1600 px/);
});

test("makers get the first listed model unless they pick another listed one", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(guide) }]);
  assert.deepEqual(MODELS, ["gpt-6-astra", "gpt-6.1-sol"]);
  assert.equal((await handle({ code: "abc-123", photos: [photo] }))[0], 200);
  assert.equal(seen.body.model, "gpt-6-astra");
  assert.equal((await handle({ code: "abc-123", photos: [photo], model: "gpt-6.1-sol" }))[0], 200);
  assert.equal(seen.body.model, "gpt-6.1-sol");
});

test("an unlisted model is refused before any AI call", async () => {
  seen = undefined;
  assert.deepEqual(await handle({ code: "abc-123", photos: [photo], model: "gpt-6-astra-pro" }), [400, { error: "model" }]);
  assert.deepEqual(await handle({ code: "abc-123", photos: [photo], model: ["gpt-6-astra"] }), [400, { error: "model" }]);
  assert.equal(seen, undefined);
  await assert.rejects(convert([photo], "gpt-6-astra-pro"), (e) => e instanceof Fail && e.code === "model");
  assert.equal(seen, undefined);
});

test("the access-code check ignores the model, so a stale stored choice can't lock a maker out", async () => {
  assert.deepEqual(await handle({ code: "abc-123", model: "nope" }), [200, { ok: true }]);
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

test("rate limit becomes busy", async () => {
  reply = () => [429, { error: { message: "slow down", type: "rate_limit" } }];
  await assert.rejects(convert([photo]), (e) => e instanceof Fail && e.code === "busy");
});
