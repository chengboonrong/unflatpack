import { randomUUID } from "node:crypto";
import { checkScene } from "./scene-check.mjs";
import { checkPhotos, convertClaude, convertOpenAI, Fail } from "./providers.mjs";

export { checkPhotos, Fail };

// AI_PROVIDER=claude (default) or openai; each reads its own key from the environment.
export const PROVIDER = (process.env.AI_PROVIDER || "claude").trim().toLowerCase();
export const KEY = { claude: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY" }[PROVIDER];
if (!KEY) throw new Error(`AI_PROVIDER must be "claude" or "openai", not "${PROVIDER}"`);

// CLAUDE_MODELS / OPENAI_MODELS: the models makers may pick, comma-separated; the first is the default.
const LIST = { claude: "CLAUDE_MODELS", openai: "OPENAI_MODELS" }[PROVIDER];
export const MODELS = (process.env[LIST] || { claude: "claude-opus-5-5", openai: "gpt-6-astra" }[PROVIDER])
  .split(",").map((s) => s.trim()).filter(Boolean);
if (!MODELS.length || MODELS.some((m) => !/^[\w.:-]+$/.test(m))) throw new Error(`${LIST} must be model ids separated by commas`);

// Server-funded callers use the configured model list. An answer may still come from
// Claude's server-side fallback after a safety decline (an earlier model of the same line); the log names it.
// signal (optional) cancels the AI call, e.g. when the maker closes the page.
export async function convert(photos, model = MODELS[0], signal) {
  if (!MODELS.includes(model)) throw new Fail(400, "model");
  return PROVIDER === "openai" ? convertOpenAI(photos, model, signal) : convertClaude(photos, model, signal);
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
