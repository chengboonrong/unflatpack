// Prompt-tuning harness for the drawer-cabinet manual.
//   node scripts/try-cabinet.mjs [--runs N]    paid: converts the two manual photos N times, checks each scene
//   node scripts/try-cabinet.mjs --check <guide.html>    free: checks the scene inside a downloaded guide
// Exit 0 only when every run passes every item.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import * as K from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { checkScene } from "../lib/scene-check.mjs";
import { makeGuide } from "../guide/scene.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SHOTS = ["manual-p1.png", "manual-p2.png"].map((f) => join(ROOT, "demo/drawer-cabinet/shots", f));
const stepOf = (scene, printed) => (scene.steps ?? []).find((s) => s.printed.trim() === printed);
const missing = (printed) => `no step printed "${printed}"`;

// Step 1 as drawn: the end box of every item of a part "2" instance, after pose and layout (the renderer's own maths).
function sidePanelRanges(scene, step) {
  const sc = makeGuide(scene).makeScene(step.n, K, G);
  const part2 = new Set(scene.shapes.filter((s) => s.part === "2").map((s) => s.id));
  const boxes = sc.items.filter((it) => part2.has(/^(.*)#\d+(\..*)?$/.exec(it.id)?.[1])).map((it) => it.box);
  // A physical panel = part "2" boxes that touch or overlap on all three axes (1 mm; boxes are in mm, scene units * MM = 1/2.5).
  const TOL = 1 / 2.5;
  const grp = boxes.map((_, i) => i);
  const root = (i) => (grp[i] === i ? i : (grp[i] = root(grp[i])));
  const near = (a, b) => [0, 1, 2].every((k) => a[k] <= b[k + 3] + TOL && b[k] <= a[k + 3] + TOL);
  boxes.forEach((a, i) => boxes.forEach((b, j) => { if (j > i && near(a, b)) grp[root(j)] = root(i); }));
  const byGroup = new Map();
  boxes.forEach((b, i) => {
    const r = byGroup.get(root(i)) ?? [Infinity, -Infinity];
    byGroup.set(root(i), [Math.min(r[0], b[0]), Math.max(r[1], b[3])]);
  });
  return [...byGroup.values()].sort((a, b) => a[0] - b[0]);
}

// The scene inside a downloaded guide; the guide already holds a checked scene, with the step numbers `n` the server added.
export function sceneFromGuide(html) {
  const m = /id="guide-data">([\s\S]*?)<\/script>/.exec(html);
  if (!m) return null;
  const d = JSON.parse(m[1]);
  for (const st of d.steps ?? []) delete st.n;
  return d;
}

export function checklist(scene) {
  const out = [];
  const item = (name, fn) => {
    let r;
    try { r = fn(); } catch (e) { r = [false, `error: ${e.message}`]; }
    out.push({ item: name, pass: r[0], why: r[1] });
  };
  const shapes = new Map((scene.shapes ?? []).map((s) => [s.id, s]));
  const onStep = (printed, fn) => () => { const s = stepOf(scene, printed); return s ? fn(s) : [false, missing(printed)]; };

  item("step 1: side panels side by side", onStep("1", (s) => {
    const r = sidePanelRanges(scene, s);
    if (r.length < 2) return [false, `${r.length} part "2" instance(s) in step 1, need 2`];
    const gap = r.slice(1).map((x, i) => x[0] - r[i][1]);
    const ok = gap.every((g) => g >= -1e-6);
    return [ok, `part "2" x-ranges ${r.map((x) => `[${x[0].toFixed(1)}, ${x[1].toFixed(1)}]`).join(" ")}`];
  }));

  // "From above" is checked in the product frame, which is right while step 4 is upright (it is for this cabinet).
  item("step 4: plugs from above", onStep("4", (s) => {
    const plugs = s.moves.filter((m) => shapes.get(m.shape)?.part === "E");
    if (!plugs.length) return [false, 'no move of a part "E" shape'];
    const bad = plugs.filter((m) => m.motion !== "slide" || [...m.keys].sort((a, b) => a.t - b.t)[0].d[2] <= 0);
    return [!bad.length, bad.length ? `${bad.map((m) => m.shape).join(", ")}: not a slide starting above` : `${plugs.length} move(s)`];
  }));

  item("step 6: cabinet on its side", onStep("6", (s) => [["on_left_side", "on_right_side"].includes(s.pose), `pose ${s.pose}`]));

  item("step 7: a visible fold", onStep("7", (s) => {
    const n = s.moves.filter((m) => m.motion === "hinge").length;
    return [n > 0, `${n} hinge move(s)`];
  }));

  item("slots and holes on the side panels", () => {
    const hit = (scene.shapes ?? []).filter((sh) => sh.part === "2" && sh.marks.some((m) => m.kind === "slot" || m.kind === "hole"));
    return [hit.length > 0, hit.length ? hit.map((sh) => sh.id).join(", ") : 'no slot/hole mark on a part "2" shape'];
  });
  return out;
}

function report(label, scene) {
  const rows = checklist(scene);
  for (const r of rows) console.log(`${label}  ${r.pass ? "PASS" : "FAIL"}  ${r.item}  (${r.why})`);
  return rows;
}
const failAll = (reason) => checklist({ shapes: [], steps: [] }).map((r) => ({ ...r, pass: false, why: reason }));

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf("--check");
  if (args.includes("--help") || args.includes("-h")) {
    console.log("usage: node scripts/try-cabinet.mjs [--runs N]\n       node scripts/try-cabinet.mjs --check <guide.html>");
    return 0;
  }
  if (at >= 0) {
    const file = args[at + 1];
    if (!file) { console.error("--check needs a guide.html"); return 2; }
    const raw = sceneFromGuide(readFileSync(file, "utf8"));
    if (!raw) { console.error("no guide-data in that file"); return 2; }
    const c = checkScene(raw);
    if (!c.ok) { console.log(`checkScene rejected: ${c.reason}`); failAll(c.reason).forEach((r) => console.log(`FAIL  ${r.item}`)); return 1; }
    return report("check", c.scene).every((r) => r.pass) ? 0 : 1;
  }

  const ri = args.indexOf("--runs");
  const runs = ri >= 0 ? Number(args[ri + 1]) : 1;
  if (!Number.isInteger(runs) || runs < 1) { console.error("--runs needs a whole number"); return 2; }

  try { process.loadEnvFile(join(ROOT, ".env.local")); } catch {} // optional
  const { convert, MODELS } = await import("../lib/convert.mjs");
  const { templateHtml } = await import("../guide/build.mjs");

  const tmp = mkdtempSync(join(tmpdir(), "cabinet-"));
  const photos = SHOTS.map((src, i) => {
    const dst = join(tmp, `p${i + 1}.jpg`);
    const sips = (...a) => execFileSync("sips", a, { encoding: "utf8" });
    sips("-s", "format", "jpeg", "-Z", "2576", src, "--out", dst);
    const dim = (k) => Number(new RegExp(`${k}: (\\d+)`).exec(sips("-g", k, dst))[1]);
    return { data: readFileSync(dst).toString("base64"), width: dim("pixelWidth"), height: dim("pixelHeight") };
  });

  mkdirSync(join(ROOT, "out"), { recursive: true });
  let ok = true;
  for (let i = 1; i <= runs; i++) {
    const t0 = Date.now();
    const label = `run ${i}`;
    let out;
    try {
      out = await convert(photos, MODELS[0]);
    } catch (e) {
      console.log(`${label}  convert failed: ${e.code || e.message} · ${e.cause?.message}`);
      if (e.answer) writeFileSync(join(ROOT, "out", `cabinet-run-${i}.txt`), e.answer);
      failAll("convert failed").forEach((r) => console.log(`${label}  FAIL  ${r.item}`));
      ok = false;
      continue;
    }
    const { guide, usage, model } = out;
    console.log(`${label}  ${((Date.now() - t0) / 1000).toFixed(1)} s  in ${usage?.input_tokens ?? "?"} / out ${usage?.output_tokens ?? "?"} tokens  ${model}`);
    const c = checkScene(guide);
    const base = join(ROOT, "out", `cabinet-run-${i}`);
    writeFileSync(`${base}.json`, JSON.stringify(c.ok ? c.scene : guide, null, 2));
    let rows;
    if (c.ok) {
      const data = JSON.stringify(c.scene).replace(/</g, "\\u003c");
      writeFileSync(`${base}.html`, templateHtml().replace('<script type="application/json" id="guide-data">null</script>', () => `<script type="application/json" id="guide-data">${data}</script>`));
      console.log(`${label}  checkScene ok`);
      rows = report(label, c.scene);
    } else {
      console.log(`${label}  checkScene rejected: ${c.reason}`);
      rows = failAll(c.reason);
      rows.forEach((r) => console.log(`${label}  FAIL  ${r.item}`));
    }
    ok &&= rows.every((r) => r.pass);
  }
  return ok ? 0 : 1;
}

if (import.meta.main) process.exitCode = await main();
