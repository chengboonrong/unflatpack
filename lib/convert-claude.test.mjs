// The Claude path against a fake streaming server: no key or network needed.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { SCENE_SCHEMA } from "./scene-schema.mjs";

let text, stop, seen;
const sse = (event, data) => `event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`;
const fake = createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  seen = { path: req.url, body: JSON.parse(body) };
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.end(
    sse("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0 } } }) +
    sse("content_block_start", { index: 0, content_block: { type: "text", text: "" } }) +
    sse("content_block_delta", { index: 0, delta: { type: "text_delta", text } }) +
    sse("content_block_stop", { index: 0 }) +
    sse("message_delta", { delta: { stop_reason: stop }, usage: { output_tokens: 20 } }) +
    sse("message_stop", {}),
  );
}).listen(0, "127.0.0.1");
await new Promise((r) => fake.once("listening", r));
after(() => fake.close());

process.env.AI_PROVIDER = "claude";
process.env.ANTHROPIC_API_KEY = "test";
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
const { convert, handle, PROVIDER } = await import("./convert.mjs");

const photo = { width: 1200, height: 1600, data: "/9j/AAAA" };
const manual = JSON.parse(readFileSync(new URL("./fixtures/mini-scene.json", import.meta.url)));
let credits, refs;
const wallet = {
  spend: async (u, ref) => { credits--; refs.push(ref); return credits; },
  grant: async (u, d, reason, ref) => { credits += d; refs.push(ref); return credits; },
};
beforeEach(() => { credits = 1; refs = []; seen = undefined; stop = "end_turn"; text = JSON.stringify(manual); });
console.log = () => {};
console.error = () => {};

test("the schema goes in the system prompt as text, not as an output format", async () => {
  const out = await convert([photo]);
  assert.equal(PROVIDER, "claude");
  assert.deepEqual(out.guide, manual);
  assert.equal(seen.body.output_config.format, undefined);
  assert.equal(seen.body.output_config.effort, "high");
  assert.ok(seen.body.system.includes(JSON.stringify(SCENE_SCHEMA)));
  assert.match(seen.body.system, /assembly manual/);
  assert.match(seen.body.system, /one JSON object and nothing else/);
});

test("an answer wrapped in code fences still parses", async () => {
  text = "```json\n" + JSON.stringify(manual) + "\n```";
  assert.deepEqual((await convert([photo])).guide, manual);
});

test("a non-JSON answer is a refunded 502", async () => {
  text = "Sorry, I can't tell what this is.";
  assert.deepEqual(await handle({ photos: [photo] }, { id: "u1" }, wallet), [502, { error: "failed" }]);
  assert.deepEqual(refs, [refs[0], refs[0].replace("spend:", "refund:")]);
  assert.equal(credits, 1);
});

test("prose before and after the JSON object still parses", async () => {
  text = "Here is the guide:\n" + JSON.stringify(manual) + "\nHope that helps!";
  assert.deepEqual((await convert([photo])).guide, manual);
});

async function logsOf(fn) {
  const logged = [];
  const [log, err] = [console.log, console.error];
  console.log = console.error = (...a) => logged.push(a.join(" "));
  try { return [await fn(), logged.join("\n")]; } finally { console.log = log; console.error = err; }
}

test("an answer that isn't valid JSON is a refunded 502 and its text is never logged", async () => {
  text = '{"a": zebra-unicorn-secret}';
  const [r, logged] = await logsOf(() => handle({ photos: [photo] }, { id: "u1" }, wallet));
  assert.deepEqual(r, [502, { error: "failed" }]);
  assert.equal(refs.length, 2);
  assert.equal(credits, 1);
  assert.match(logged, /answer is not valid JSON/);
  assert.ok(!logged.includes("zebra"), logged);
});

test("a cut-off answer logs its output tokens", async () => {
  stop = "max_tokens";
  const [r, logged] = await logsOf(() => handle({ photos: [photo] }, { id: "u1" }, wallet));
  assert.deepEqual(r, [502, { error: "failed" }]);
  assert.equal(credits, 1);
  assert.match(logged, /cut off \(max_tokens\) · out 20/);
});

test("the Fail for unparseable text carries a non-enumerable answer", async () => {
  text = "not json at all";
  const e = await convert([photo]).then(() => null, (x) => x);
  assert.equal(e.status, 502);
  assert.equal(e.answer, text);
  assert.ok(!Object.keys(e).includes("answer"));
});

test("a JSON answer that breaks the schema is a refunded 502", async () => {
  text = JSON.stringify({ ...manual, extra: 1 });
  assert.deepEqual(await handle({ photos: [photo] }, { id: "u1" }, wallet), [502, { error: "failed" }]);
  assert.equal(credits, 1);
});

test("a good answer costs one credit", async () => {
  const [status, body] = await handle({ photos: [photo] }, { id: "u1" }, wallet);
  assert.equal(status, 200);
  assert.equal(body.guide.steps[0].n, 1);
  assert.equal(credits, 0);
});
