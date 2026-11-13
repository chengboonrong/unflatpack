import Anthropic from "@anthropic-ai/sdk";
import { createHash, timingSafeEqual } from "node:crypto";

const MAX_PHOTOS = 12;
const MAX_EDGE = 2576; // the model's long-edge limit; larger images get resized and the boxes stop matching
const MAX_B64 = 5_000_000;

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
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const digest = (s) => createHash("sha256").update(s).digest();

// ACCESS_CODES="owner:ABCDE-FGHIJ,friend:KLMNP-QRSTU"; returns the name or null.
export function who(code) {
  if (typeof code !== "string" || !code.trim()) return null;
  const given = digest(code.trim().toUpperCase());
  let found = null;
  for (const entry of (process.env.ACCESS_CODES || "").split(",")) {
    const [name, secret] = entry.split(":").map((s) => s?.trim());
    if (!name || !secret) continue;
    if (timingSafeEqual(given, digest(secret.toUpperCase())) && !found) found = name;
  }
  return found;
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

export async function convert(photos) {
  const content = photos.flatMap((p, i) => [
    { type: "text", text: `Photo ${i + 1}: ${p.width}×${p.height} px` },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.data } },
  ]);
  content.push({ type: "text", text: `Make the guide from these ${photos.length} photos, in this order.` });

  const client = new Anthropic();
  let msg;
  try {
    msg = await client.beta.messages
      .stream({
        model: "claude-opus-5-5",
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM,
        output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } },
        messages: [{ role: "user", content }],
      })
      .finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new Fail(503, "busy");
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new Fail(500, "server");
    if (e instanceof Anthropic.BadRequestError) throw new Fail(400, "photos");
    if (e instanceof Anthropic.APIError && (e.status === 529 || e.status >= 500)) throw new Fail(503, "busy");
    throw e;
  }
  if (msg.stop_reason === "refusal") throw new Fail(422, "declined");
  if (msg.stop_reason !== "end_turn") throw new Fail(502, "failed");
  const text = msg.content.find((b) => b.type === "text")?.text;
  return { guide: JSON.parse(text), usage: msg.usage, model: msg.model };
}

// One entry point for the local server and, later, a hosted function. Returns [status, json].
export async function handle(body) {
  const name = who(body?.code);
  if (!name) return [401, { error: "code" }];
  if (body.photos === undefined) return [200, { ok: true }];
  if (!checkPhotos(body.photos)) return [400, { error: "photos" }];
  const t = Date.now();
  try {
    const { guide, usage, model } = await convert(body.photos);
    console.log(
      `[convert] ${name} · ${body.photos.length} photos · ${Math.round((Date.now() - t) / 1000)}s · in ${usage.input_tokens} out ${usage.output_tokens} · ${model}`,
    );
    return [200, { guide }];
  } catch (e) {
    console.error(`[convert] ${name} · failed after ${Math.round((Date.now() - t) / 1000)}s · ${e.code || e.name}: ${e.message}`);
    return e instanceof Fail ? [e.status, { error: e.code }] : [500, { error: "failed" }];
  }
}
