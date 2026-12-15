import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleKey } from "./providers.mjs";

const photos = [{ width: 1200, height: 1600, data: "/9j/AAAA" }];
const text = readFileSync(new URL("./fixtures/mini-scene.json", import.meta.url), "utf8");

test("missing keys and unknown providers never use server credentials", async (t) => {
  const network = t.mock.method(globalThis, "fetch", () => assert.fail());
  for (const body of [{ provider: "claude" }, { provider: "openai", apiKey: " " }, { provider: "constructor", apiKey: "test" }]) {
    assert.deepEqual(await handleKey({ ...body, photos }), [400, { error: "key" }]);
  }
  assert.equal(network.mock.callCount(), 0);
});

test("each provider gets only its own key and errors never echo it", async (t) => {
  const calls = [], logs = [];
  for (const level of ["log", "error", "warn"]) t.mock.method(console, level, (...args) => logs.push(...args));
  const network = t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = new Headers(options.headers);
    const key = headers.get("x-api-key") || headers.get("x-goog-api-key") || headers.get("authorization");
    calls.push([new URL(url).hostname, key]);
    return Response.json({ error: { message: key, type: "authentication_error" } }, { status: 401 });
  });
  for (const provider of ["openai", "claude", "gemini"]) {
    assert.deepEqual(await handleKey({ provider, apiKey: "private-" + provider, photos }), [400, { error: "key" }]);
  }
  assert.deepEqual(calls, [
    ["api.openai.com", "Bearer private-openai"],
    ["api.anthropic.com", "Bearer private-claude"],
    ["generativelanguage.googleapis.com", "private-gemini"],
  ]);
  assert.equal(JSON.parse(network.mock.calls[1].arguments[1].body).model, "claude-opus-5-5");
  assert.doesNotMatch(JSON.stringify(logs), /private-/);
});

test("Gemini sends labeled JPEGs and returns only validated guides", async (t) => {
  let output = text, request;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    request = JSON.parse(options.body);
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: output }] } }] });
  });
  const body = { provider: "gemini", apiKey: "test", photos };
  const [status, result] = await handleKey(body);
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(result), ["guide"]);
  assert.equal(result.guide.steps[0].n, 1);
  assert.equal(request.contents[0].parts[1].inlineData.data, photos[0].data);
  output = JSON.stringify({ ...JSON.parse(text), extra: true });
  assert.deepEqual(await handleKey(body), [502, { error: "failed" }]);
});
