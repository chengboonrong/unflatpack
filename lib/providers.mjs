import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { SCENE_SCHEMA, SCENE_SYSTEM } from "./scene-schema.mjs";
import { checkScene } from "./scene-check.mjs";

const MAX_PHOTOS = 12;
const MAX_EDGE = 2576; // the model's long-edge limit; larger images get resized
const MAX_B64 = 5_000_000;

export class Fail extends Error {
  constructor(status, code, cause) {
    super(code, { cause });
    this.status = status;
    this.code = code;
  }
}

export function checkPhotos(photos) {
  if (!Array.isArray(photos) || photos.length < 1 || photos.length > MAX_PHOTOS) return false;
  return photos.every(
    (p) =>
      p &&
      Number.isInteger(p.width) && Number.isInteger(p.height) &&
      p.width > 0 && p.height > 0 && Math.max(p.width, p.height) <= MAX_EDGE &&
      typeof p.data === "string" && p.data.length <= MAX_B64 &&
      p.data.startsWith("/9j/") && /^[A-Za-z0-9+/]+=*$/.test(p.data),
  );
}

const ask = (photos) => `Make the guide from these ${photos.length} photos, in this order.`;
const label = (p, i) => `Photo ${i + 1}: ${p.width}×${p.height} px`;

// Both SDKs name their errors the same way.
function failFrom(e, SDK) {
  if (e.code === "insufficient_quota") return new Fail(500, "server", e); // OpenAI billing ran out; retrying won't help
  if (e instanceof SDK.RateLimitError) return new Fail(503, "busy", e);
  if (e instanceof SDK.AuthenticationError || e instanceof SDK.PermissionDeniedError) return new Fail(500, "server", e);
  if (e instanceof SDK.BadRequestError) return new Fail(400, "photos", e);
  if (e instanceof SDK.APIError && (e.status === 529 || e.status >= 500)) return new Fail(503, "busy", e);
  return e;
}

// Claude's structured-output grammar can't hold SCENE_SCHEMA (too large), so the schema goes in as text
// and checkScene enforces it before display.
const JSON_SYSTEM = `${SCENE_SYSTEM}\n\nReply with one JSON object and nothing else (no prose, no code fences). It must match this JSON Schema exactly: every listed key present, no other keys, enum values exactly as listed:\n${JSON.stringify(SCENE_SCHEMA)}`;

export async function convertClaude(photos, model, signal, apiKey) {
  const content = photos.flatMap((p, i) => [
    { type: "text", text: label(p, i) },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.data } },
  ]);
  content.push({ type: "text", text: ask(photos) });

  const client = new Anthropic(apiKey ? { apiKey, dangerouslyAllowBrowser: true, baseURL: "https://api.anthropic.com", logLevel: "off", fetchOptions: { redirect: "error" } } : undefined);
  let msg;
  try {
    msg = await client.beta.messages
      .stream({
        model,
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: JSON_SYSTEM,
        output_config: { effort: "high" },
        messages: [{ role: "user", content }],
      }, { signal })
      .finalMessage();
  } catch (e) {
    throw failFrom(e, Anthropic);
  }
  if (msg.stop_reason === "refusal") throw new Fail(422, "declined");
  if (msg.stop_reason !== "end_turn") throw new Fail(502, "failed", new Error(`cut off (${msg.stop_reason}) · out ${Number(msg.usage?.output_tokens)}`));
  const text = msg.content.find((b) => b.type === "text")?.text ?? "";
  const a = text.indexOf("{"), z = text.lastIndexOf("}");
  return { guide: parseAnswer(a < 0 || z < a ? "" : text.slice(a, z + 1), text), usage: msg.usage, model: msg.model };
}

// handle() logs the Fail's message and its cause's message, so neither may carry model text:
// a JSON.parse error quotes the text it choked on. The answer rides along non-enumerable, for a tuning script to save.
function parseAnswer(json, answer) {
  try {
    return JSON.parse(json);
  } catch {
    const f = new Fail(502, "failed", new Error("answer is not valid JSON"));
    Object.defineProperty(f, "answer", { value: answer });
    throw f;
  }
}

export async function convertOpenAI(photos, model, signal, apiKey) {
  const content = photos.flatMap((p, i) => [
    { type: "input_text", text: label(p, i) },
    // "original" keeps the photo at its own size.
    { type: "input_image", image_url: `data:image/jpeg;base64,${p.data}`, detail: "original" },
  ]);
  content.push({ type: "input_text", text: ask(photos) });

  const client = new OpenAI(apiKey ? { apiKey, dangerouslyAllowBrowser: true, baseURL: "https://api.openai.com/v1", organization: null, project: null, logLevel: "off", fetchOptions: { redirect: "error" } } : undefined);
  let r;
  try {
    r = await client.responses.create({
      model,
      instructions: SCENE_SYSTEM,
      input: [{ role: "user", content }],
      reasoning: { effort: "high" },
      store: false, // OpenAI keeps responses 30 days by default; the page promises photos aren't kept
      max_output_tokens: 64000,
      text: { format: { type: "json_schema", name: "scene", schema: SCENE_SCHEMA, strict: true } },
    }, { signal });
  } catch (e) {
    throw failFrom(e, OpenAI);
  }
  const parts = r.output.filter((o) => o.type === "message").flatMap((o) => o.content);
  if (parts.some((c) => c.type === "refusal") || r.incomplete_details?.reason === "content_filter") throw new Fail(422, "declined");
  if (r.status !== "completed") throw new Fail(502, "failed");
  return { guide: parseAnswer(r.output_text, r.output_text), usage: r.usage, model: r.model };
}

async function convertGemini(photos, model, signal, apiKey) {
  const parts = photos.flatMap((p, i) => [
    { text: label(p, i) },
    { inlineData: { mimeType: "image/jpeg", data: p.data } },
  ]);
  parts.push({ text: ask(photos) });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", signal, redirect: "error",
    headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: JSON_SYSTEM }] },
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  const result = await res.json();
  if (result.error?.details?.some((d) => d.reason === "API_KEY_INVALID") || [401, 403].includes(res.status)) throw new Fail(400, "key");
  if (!res.ok) throw new Fail(res.status === 400 ? 400 : 503, res.status === 400 ? "photos" : "busy");
  const candidate = result.candidates?.[0];
  if (result.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY") throw new Fail(422, "declined");
  if (candidate?.finishReason !== "STOP") throw new Fail(502, "failed");
  const text = candidate.content.parts.filter((p) => !p.thought).map((p) => p.text).join("");
  return { guide: parseAnswer(text, text) };
}

// Personal requests never use the server's credentials, wallet or provider error logs.
const personal = {
  claude: [convertClaude, "claude-sonnet-5-5"],
  openai: [convertOpenAI, "gpt-6-astra"],
  gemini: [convertGemini, "gemini-3.6-flash"],
};

export async function handleKey(body, signal) {
  const { provider, apiKey, photos } = body ?? {};
  if (typeof provider !== "string" || !Object.hasOwn(personal, provider) ||
      typeof apiKey !== "string" || !/^[!-~]{1,512}$/.test(apiKey)) return [400, { error: "key" }];
  if (!checkPhotos(photos)) return [400, { error: "photos" }];
  const [run, model] = personal[provider];
  try {
    const { guide } = await run(photos, model, signal, apiKey);
    if (!guide?.is_manual || !guide.steps?.length) return [422, { error: "not_manual" }];
    const checked = checkScene(guide);
    if (checked.ok && !signal?.aborted) return [200, { guide: checked.scene }];
  } catch (e) {
    if (e instanceof Fail) return e.code === "server" ? [400, { error: "key" }] : [e.status, { error: e.code }];
  }
  return [502, { error: "failed" }];
}
