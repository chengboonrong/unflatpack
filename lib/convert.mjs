import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { randomUUID } from "node:crypto";
import { SCENE_SCHEMA, SCENE_SYSTEM } from "./scene-schema.mjs";
import { checkScene } from "./scene-check.mjs";

const MAX_PHOTOS = 12;
const MAX_EDGE = 2576; // the model's long-edge limit; larger images get resized
const MAX_B64 = 5_000_000;

// AI_PROVIDER=claude (default) or openai; each reads its own key from the environment.
export const PROVIDER = (process.env.AI_PROVIDER || "claude").trim().toLowerCase();
export const KEY = { claude: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY" }[PROVIDER];
if (!KEY) throw new Error(`AI_PROVIDER must be "claude" or "openai", not "${PROVIDER}"`);

// CLAUDE_MODELS / OPENAI_MODELS: the models makers may pick, comma-separated; the first is the default.
const LIST = { claude: "CLAUDE_MODELS", openai: "OPENAI_MODELS" }[PROVIDER];
export const MODELS = (process.env[LIST] || { claude: "claude-opus-5-5", openai: "gpt-6-astra" }[PROVIDER])
  .split(",").map((s) => s.trim()).filter(Boolean);
if (!MODELS.length || MODELS.some((m) => !/^[\w.:-]+$/.test(m))) throw new Error(`${LIST} must be model ids separated by commas`);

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

// Server-funded callers use the configured model list. An answer may still come from
// Claude's server-side fallback after a safety decline (an earlier model of the same line); the log names it.
// signal (optional) cancels the AI call, e.g. when the maker closes the page.
export async function convert(photos, model = MODELS[0], signal) {
  if (!MODELS.includes(model)) throw new Fail(400, "model");
  return PROVIDER === "openai" ? convertOpenAI(photos, model, signal) : convertClaude(photos, model, signal);
}

// Claude's structured-output grammar can't hold SCENE_SCHEMA (too large), so the schema goes in as text
// and checkScene enforces it on the server.
const JSON_SYSTEM = `${SCENE_SYSTEM}\n\nReply with one JSON object and nothing else (no prose, no code fences). It must match this JSON Schema exactly: every listed key present, no other keys, enum values exactly as listed:\n${JSON.stringify(SCENE_SCHEMA)}`;

async function convertClaude(photos, model, signal, apiKey) {
  const content = photos.flatMap((p, i) => [
    { type: "text", text: label(p, i) },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.data } },
  ]);
  content.push({ type: "text", text: ask(photos) });

  const client = new Anthropic(apiKey ? { apiKey, baseURL: "https://api.anthropic.com", logLevel: "off", fetchOptions: { redirect: "error" } } : undefined);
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

async function convertOpenAI(photos, model, signal, apiKey) {
  const content = photos.flatMap((p, i) => [
    { type: "input_text", text: label(p, i) },
    // "original" keeps the photo at its own size.
    { type: "input_image", image_url: `data:image/jpeg;base64,${p.data}`, detail: "original" },
  ]);
  content.push({ type: "input_text", text: ask(photos) });

  const client = new OpenAI(apiKey ? { apiKey, baseURL: "https://api.openai.com/v1", organization: null, project: null, logLevel: "off", fetchOptions: { redirect: "error" } } : undefined);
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

// One entry point for the local server and, later, a hosted function. Returns [status, json].
// A guide costs one credit, spent before the AI call and refunded when no guide is made.
// signal (optional) aborts when the maker has gone; the AI call is cancelled and the credit refunded.
export async function handle(body, user, wallet, signal) {
  if (!user) return [401, { error: "auth" }];
  if (!checkPhotos(body?.photos)) return [400, { error: "photos" }];
  const model = body.model ?? MODELS[0];
  if (!MODELS.includes(model)) return [400, { error: "model" }];
  const id = randomUUID();
  let credits;
  try {
    credits = await wallet.spend(user.id, `spend:${id}`);
  } catch (e) {
    if (e.message === "no_credits") return [402, { error: "credits" }];
    if (e.message === "daily_limit") return [429, { error: "limit" }];
    console.error(`[convert] ${user.id} · spend:${id} failed: ${e.message}`);
    return [500, { error: "server" }];
  }
  const refund = async () => {
    try {
      await wallet.grant(user.id, 1, "refund", `refund:${id}`);
    } catch (e) {
      console.error(`refund failed refund:${id}: ${e.message}`);
    }
  };
  const t = Date.now();
  try {
    const { guide, usage, model: used } = await convert(body.photos, model, signal);
    console.log(
      `[convert] ${user.id} · ${body.photos.length} photos · ${Math.round((Date.now() - t) / 1000)}s · in ${usage.input_tokens} out ${usage.output_tokens} · ${used}`,
    );
    if (signal?.aborted) {
      console.error(`[convert] ${user.id} · the maker left before the guide was sent; refunded`);
      await refund();
      return [500, { error: "failed" }];
    }
    if (!guide.is_manual || !guide.steps?.length) {
      await refund();
      return [422, { error: "not_manual" }];
    }
    let c;
    try {
      c = checkScene(guide);
    } catch (e) {
      c = { ok: false, reason: e.message };
    }
    if (!c.ok) {
      console.log(`[convert] ${user.id} · scene rejected: ${c.reason} · out ${usage.output_tokens}`);
      await refund();
      return [502, { error: "failed" }];
    }
    return [200, { guide: c.scene, credits }];
  } catch (e) {
    console.error(`[convert] ${user.id} · failed after ${Math.round((Date.now() - t) / 1000)}s · ${e.code || e.name}: ${e.message}${e.cause ? ` (${e.cause.status ?? ""} ${String(e.cause.message).replace(/sk-[\w*-]+/g, "sk-…")})` : ""}`);
    await refund();
    return e instanceof Fail ? [e.status, { error: e.code }] : [500, { error: "failed" }];
  }
}
