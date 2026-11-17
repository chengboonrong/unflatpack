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
  if (!fin(m.stagger) || m.stagger < 0 || m.stagger > 5) return `${where}: stagger must be 0..5 seconds`;
  if (m.motion === "slide") {
    // Only slide uses keys; its hinge is a placeholder.
    if (!Array.isArray(m.keys) || !m.keys.length) return `${where}: slide has no keys`;
    for (const k of m.keys) if (!fin(k.t) || !vec(k.d, 3)) return `${where}: a key needs t and a 3-number d`;
    if (m.keys.some((k) => k.t < 0 || k.t > 30)) return `${where}: a key's t must be 0..30 seconds`;
    if (m.keys.at(-1).d.some((n) => n !== 0)) return `${where}: slide must end at [0,0,0]`;
  } else if (m.motion === "hinge") {
    // Only hinge uses hinge; keys are ignored.
    if (!EDGES.includes(m.hinge?.edge)) return `${where}: unknown hinge edge`;
    if (!fin(m.hinge.from_deg) || Math.abs(m.hinge.from_deg) > 180) return `${where}: hinge from_deg must be within -180..180`;
  } else return `${where}: unknown motion ${m.motion}`;
  return null;
}

// Validates v against the subset of JSON Schema SCENE_SCHEMA uses; returns the first violation or null.
function schemaError(v, s, at) {
  const bad = (what) => `${at} ${what}`;
  const key = (k) => (at ? `${at}.${k}` : k);
  if (s.enum) return s.enum.includes(v) ? null : bad(`not one of ${s.enum.join(", ")}`);
  switch (s.type) {
    case "boolean": return typeof v === "boolean" ? null : bad("not a boolean");
    case "string": return typeof v === "string" ? null : bad("not a string");
    case "number": return fin(v) ? null : bad("not a number");
    case "integer": return Number.isInteger(v) ? null : bad("not an integer");
    case "array":
      if (!Array.isArray(v)) return bad("not an array");
      for (let i = 0; i < v.length; i++) {
        const e = schemaError(v[i], s.items, `${at}[${i}]`);
        if (e) return e;
      }
      return null;
    case "object":
      if (!v || typeof v !== "object" || Array.isArray(v)) return bad("not an object");
      for (const k of s.required) if (!Object.hasOwn(v, k)) return `${key(k)} missing`;
      for (const k of Object.keys(v)) if (!Object.hasOwn(s.properties, k)) return `${key(k)} not allowed`;
      for (const k of s.required) {
        const e = schemaError(v[k], s.properties[k], key(k));
        if (e) return e;
      }
      return null;
  }
  return null;
}

export function checkScene(scene) {
  const bad = schemaError(scene, SCENE_SCHEMA, "");
  if (bad) return { ok: false, reason: `schema: ${bad.trim()}` };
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
