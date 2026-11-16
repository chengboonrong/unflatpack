import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { randomUUID } from "node:crypto";

const MAX_PHOTOS = 12;
const MAX_EDGE = 2576; // the model's long-edge limit; larger images get resized and the boxes stop matching
const MAX_B64 = 5_000_000;

// AI_PROVIDER=claude (default) or openai; each reads its own key from the environment.
export const PROVIDER = (process.env.AI_PROVIDER || "claude").trim().toLowerCase();
const KEY = { claude: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY" }[PROVIDER];
if (!KEY) throw new Error(`AI_PROVIDER must be "claude" or "openai", not "${PROVIDER}"`);
if (!process.env[KEY]) throw new Error(`AI_PROVIDER=${PROVIDER} needs ${KEY} (set it in the environment or .env.local)`);

// CLAUDE_MODELS / OPENAI_MODELS: the models makers may pick, comma-separated; the first is the default.
const LIST = { claude: "CLAUDE_MODELS", openai: "OPENAI_MODELS" }[PROVIDER];
export const MODELS = (process.env[LIST] || { claude: "claude-opus-5-5", openai: "gpt-6-astra" }[PROVIDER])
  .split(",").map((s) => s.trim()).filter(Boolean);
if (!MODELS.length || MODELS.some((m) => !/^[\w.:-]+$/.test(m))) throw new Error(`${LIST} must be model ids separated by commas`);

const pair = {
  type: "object",
  properties: { zh: { type: "string" }, en: { type: "string" } },
  required: ["zh", "en"],
  additionalProperties: false,
};
const box = {
  type: "object",
  properties: {
    photo: { type: "integer" },
    x0: { type: "integer" },
    y0: { type: "integer" },
    x1: { type: "integer" },
    y1: { type: "integer" },
  },
  required: ["photo", "x0", "y0", "x1", "y1"],
  additionalProperties: false,
};
const SCHEMA = {
  type: "object",
  properties: {
    is_manual: { type: "boolean" },
    title: pair,
    parts: {
      type: "array",
      items: {
        type: "object",
        properties: { code: { type: "string" }, qty: { type: "string" }, name: pair, figure: { anyOf: [box, { type: "null" }] } },
        required: ["code", "qty", "name", "figure"],
        additionalProperties: false,
      },
    },
    tools: { type: "array", items: pair },
    warnings: { type: "array", items: pair },
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: {
          number: { type: "integer" },
          title: pair,
          text: pair,
          tip: pair,
          uses: {
            type: "array",
            items: {
              type: "object",
              properties: { code: { type: "string" }, qty: { type: "string" } },
              required: ["code", "qty"],
              additionalProperties: false,
            },
          },
          figure: box,
        },
        required: ["number", "title", "text", "tip", "uses", "figure"],
        additionalProperties: false,
      },
    },
    notes: { type: "array", items: pair },
  },
  required: ["is_manual", "title", "parts", "tools", "warnings", "steps", "notes"],
  additionalProperties: false,
};

const SYSTEM = `You turn photos of a paper assembly manual into a step-by-step guide that ordinary people follow on a phone while they build. Every text field is written twice: zh in Simplified Chinese and en in English.

Stay faithful to the manual:
- Keep its steps, step numbers, order and part codes exactly as printed. If it prints no step numbers, number the steps 1, 2, 3 in reading order.
- Many manuals have no words. Describe what each drawing shows: which parts go where, which way they face, which fastener holds them. One or two short sentences per step, in plain everyday words.
- title is what the product is, as the manual shows it (for example "six-drawer rolling cabinet"). Name parts by what they look like (side panel, drawer front, caster wheel). Never invent a brand, model name, dimension, material or claim the manual does not show.
- qty is the quantity printed in the manual. If none is printed but the drawing clearly shows how many, use that count. Otherwise leave qty empty.
- Where a drawing is unclear or could be read two ways, say so plainly in that step's tip instead of guessing. Otherwise the tip is a practical hint taken from the drawing (a magnified detail, an arrow, a part that clicks in), or empty strings when there is nothing useful to add.
- warnings: only what the manual shows (warning symbols, two-person lifts, wall anchoring). tools: only what the manual shows, or what a fastener in it clearly needs (a cross-head screwdriver for cross-head screws).
- notes: anything about the manual as a whole a reader should know, such as missing pages, pages that look out of order or steps that cannot be read. Empty when there is nothing to say.
- If the photos are not an assembly manual, set is_manual to false and leave the lists empty.

Figures: for each step, box that step's drawing on its photo. photo is the photo's number (1 is the first photo); x0, y0 is the top-left corner and x1, y1 the bottom-right, in pixels of that photo. Include the step's printed number, its magnified detail circles and arrows; leave out neighbouring steps. For each part in the parts list, box its small drawing the same way, or use null when the manual has no picture of it.

Write zh as a Chinese writer would, not as a translation. Keep the English short and plain.`;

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

// Every caller goes through here, so the model list is enforced here. An answer may still come from
// Claude's server-side fallback after a safety decline (an earlier model of the same line); the log names it.
// signal (optional) cancels the AI call, e.g. when the maker closes the page.
export async function convert(photos, model = MODELS[0], signal) {
  if (!MODELS.includes(model)) throw new Fail(400, "model");
  return PROVIDER === "openai" ? convertOpenAI(photos, model, signal) : convertClaude(photos, model, signal);
}

async function convertClaude(photos, model, signal) {
  const content = photos.flatMap((p, i) => [
    { type: "text", text: label(p, i) },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.data } },
  ]);
  content.push({ type: "text", text: ask(photos) });

  const client = new Anthropic();
  let msg;
  try {
    msg = await client.beta.messages
      .stream({
        model,
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM,
        output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } },
        messages: [{ role: "user", content }],
      }, { signal })
      .finalMessage();
  } catch (e) {
    throw failFrom(e, Anthropic);
  }
  if (msg.stop_reason === "refusal") throw new Fail(422, "declined");
  if (msg.stop_reason !== "end_turn") throw new Fail(502, "failed");
  const text = msg.content.find((b) => b.type === "text")?.text;
  return { guide: JSON.parse(text), usage: msg.usage, model: msg.model };
}

async function convertOpenAI(photos, model, signal) {
  const content = photos.flatMap((p, i) => [
    { type: "input_text", text: label(p, i) },
    // "original" keeps the photo at its own size, so the boxes come back in our pixels.
    { type: "input_image", image_url: `data:image/jpeg;base64,${p.data}`, detail: "original" },
  ]);
  content.push({ type: "input_text", text: ask(photos) });

  const client = new OpenAI();
  let r;
  try {
    r = await client.responses.create({
      model,
      instructions: SYSTEM,
      input: [{ role: "user", content }],
      reasoning: { effort: "high" },
      store: false, // OpenAI keeps responses 30 days by default; the page promises photos aren't kept
      max_output_tokens: 64000,
      text: { format: { type: "json_schema", name: "guide", schema: SCHEMA, strict: true } },
    }, { signal });
  } catch (e) {
    throw failFrom(e, OpenAI);
  }
  const parts = r.output.filter((o) => o.type === "message").flatMap((o) => o.content);
  if (parts.some((c) => c.type === "refusal") || r.incomplete_details?.reason === "content_filter") throw new Fail(422, "declined");
  if (r.status !== "completed") throw new Fail(502, "failed");
  return { guide: JSON.parse(r.output_text), usage: r.usage, model: r.model };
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
    return [200, { guide, credits }];
  } catch (e) {
    console.error(`[convert] ${user.id} · failed after ${Math.round((Date.now() - t) / 1000)}s · ${e.code || e.name}: ${e.message}${e.cause ? ` (${e.cause.status ?? ""} ${String(e.cause.message).replace(/sk-[\w*-]+/g, "sk-…")})` : ""}`);
    await refund();
    return e instanceof Fail ? [e.status, { error: e.code }] : [500, { error: "failed" }];
  }
}
