// Server-side check of an AI scene before a maker sees it: rejects bad geometry, numbers steps 1..n.
import { SCENE_SCHEMA } from "./scene-schema.mjs";

const LIMIT_MM = 5000;
const MAX_SHAPES = 80;
const MAX_COUNT = 200;
const EDGES = SCENE_SCHEMA.properties.steps.items.properties.moves.items.properties.hinge.properties.edge.enum;

const fin = (n) => typeof n === "number" && Number.isFinite(n);
const vec = (v, len) => Array.isArray(v) && v.length === len && v.every(fin);
const inBounds = (v) => v.every((n) => Math.abs(n) <= LIMIT_MM);

function checkShape(sh) {
  const at = `shape ${sh.id}`;
  if (!vec(sh.min, 3) || !vec(sh.max, 3) || !vec(sh.step, 3)) return `${at}: min, max and step need 3 finite numbers`;
  if (!inBounds(sh.min) || !inBounds(sh.max) || !inBounds(sh.step)) return `${at}: a coordinate is beyond ${LIMIT_MM} mm`;
  if (sh.min.some((n, i) => n >= sh.max[i])) return `${at}: min is not below max on every axis`;
  if (!Number.isInteger(sh.count) || sh.count < 1 || sh.count > MAX_COUNT) return `${at}: count ${sh.count} is not 1..${MAX_COUNT}`;
  for (const m of sh.marks ?? []) {
    if (!vec(m.at, 2) || !vec(m.size, 2)) return `${at}: a mark needs 2-number at and size`;
  }
  return null;
}

function checkRange(r, shapes, where) {
  const sh = shapes.get(r.shape);
  if (!sh) return `${where}: unknown shape ${r.shape}`;
  if (!Number.isInteger(r.first) || !Number.isInteger(r.last) || r.first < 0 || r.first > r.last || r.last >= sh.count) {
    return `${where}: shape ${sh.id} has ${sh.count} instances, asked for ${r.first}..${r.last}`;
  }
  return null;
}

function checkMove(m, shapes, where) {
  const bad = checkRange(m, shapes, where);
  if (bad) return bad;
  if (!fin(m.stagger) || m.stagger < 0) return `${where}: stagger must be a number of seconds, 0 or more`;
  if (m.motion === "slide") {
    // Only slide uses keys; its hinge is a placeholder.
    if (!Array.isArray(m.keys) || !m.keys.length) return `${where}: slide has no keys`;
    for (const k of m.keys) if (!fin(k.t) || !vec(k.d, 3)) return `${where}: a key needs t and a 3-number d`;
    if (m.keys.at(-1).d.some((n) => n !== 0)) return `${where}: slide must end at [0,0,0]`;
  } else if (m.motion === "hinge") {
    // Only hinge uses hinge; keys are ignored.
    if (!EDGES.includes(m.hinge?.edge)) return `${where}: unknown hinge edge`;
    if (!fin(m.hinge.from_deg) || Math.abs(m.hinge.from_deg) > 180) return `${where}: hinge from_deg must be within -180..180`;
  } else return `${where}: unknown motion ${m.motion}`;
  return null;
}

export function checkScene(scene) {
  const out = structuredClone(scene);
  if (!out?.is_manual) return { ok: true, scene: out };
  const fail = (reason) => ({ ok: false, reason });

  if (!Array.isArray(out.shapes) || out.shapes.length > MAX_SHAPES) return fail(`more than ${MAX_SHAPES} shapes`);
  const shapes = new Map();
  for (const sh of out.shapes) {
    if (shapes.has(sh.id)) return fail(`shape ${sh.id}: duplicate id`);
    shapes.set(sh.id, sh);
    const bad = checkShape(sh);
    if (bad) return fail(bad);
  }

  if (!Array.isArray(out.steps) || !out.steps.length) return fail("no steps");
  if (!out.steps.some((s) => s.moves?.length)) return fail("no steps with a move");
  for (const [i, st] of out.steps.entries()) {
    st.n = i + 1;
    for (const r of st.still ?? []) {
      const bad = checkRange(r, shapes, `step ${st.n} still`);
      if (bad) return fail(bad);
    }
    for (const m of st.moves ?? []) {
      const bad = checkMove(m, shapes, `step ${st.n} move`);
      if (bad) return fail(bad);
    }
  }
  return { ok: true, scene: out };
}
