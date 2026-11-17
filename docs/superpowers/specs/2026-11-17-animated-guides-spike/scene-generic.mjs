// Generic scene: renders the model's scene JSON with the cabinet demo's interface and helpers.
// No imports: build-ai.mjs replaces DATA with the JSON and inlines this file, with the kit passed in as K and G.
const DATA = __DATA__;

export const VIEW = { W: 600, H: 520 };
const MM = 1 / 2.5; // the demo's unit is ~2.5 mm; keeps the bench, label and pins at the demo's proportions
const AZ = { three_quarter: 52, front: 82, side: 22 };

export const PARTS = DATA.parts.map((p) => [p.code, p.name, p.count]);
export const STEPS = DATA.steps.map((s) => ({
  title: s.title, text: s.text, tip: s.tip,
  uses: s.uses.map((u) => u.code),
  qty: Object.fromEntries(s.uses.filter((u) => u.qty > 0).map((u) => [u.code, u.qty])),
}));

// ───────────────────────── small math (from the demo) ─────────────────────────
const POSE = {
  upright: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  on_left_side: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  on_right_side: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  on_back: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  on_front: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  upside_down: [[1, 0, 0], [0, -1, 0], [0, 0, -1]],
};
const mul = (m, p) => [0, 1, 2].map((r) => m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2]);
const cornersOf = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]]);
function boxOf(m, b) {
  const pts = cornersOf(b).map((p) => mul(m, p));
  return [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))).concat([0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]))));
}
const shift = (b, d) => [b[0] + d[0], b[1] + d[1], b[2] + d[2], b[3] + d[0], b[4] + d[1], b[5] + d[2]];
const easeInOut = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
export function offsetAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b] = keys[i];
    if (t <= t1) {
      const [t0, a] = keys[i - 1];
      const u = easeInOut((t - t0) / (t1 - t0 || 1));
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
  }
  return keys[keys.length - 1][1];
}

// ───────────────────────── the scene builder ─────────────────────────
export function makeScene(n, K, G) {
  const st = DATA.steps[n - 1];
  const m = POSE[st.pose] ?? POSE.upright;
  const camera = { azimuth: AZ[st.view] ?? 52, elevation: 30 };
  const shapes = Object.fromEntries(DATA.shapes.map((s) => [s.id, s]));
  const items = [], movers = {}, counts = [];

  // Collect the instances first (product frame, scaled), then pose them and centre them on the bench.
  const raw = [];
  const take = (r, mv) => {
    const s = shapes[r.shape];
    if (!s) return;
    const cnt = Math.max(1, s.count | 0);
    for (let i = Math.max(0, r.first); i <= Math.min(cnt - 1, r.last); i++) {
      const d = s.step.map((v) => v * i * MM), o = r.offset.map((v) => v * MM);
      const box = [...s.min, ...s.max].map((v, k) => v * MM + d[k % 3] + o[k % 3]);
      let keys = null;
      if (mv) {
        const dt = (i - r.first) * (mv.stagger || 0);
        keys = [...mv.keys].sort((a, b) => a.t - b.t).map((k) => [k.t + dt, mul(m, k.d.map((v) => v * MM))]);
        keys.push([keys.length ? keys[keys.length - 1][0] : 0, [0, 0, 0]]); // the model was told to end at 0; force it
      }
      raw.push({ id: `${s.id}#${i}`, s, box: boxOf(m, box), keys, label: mv?.label });
    }
  };
  st.still.forEach((r) => take(r, null));
  st.moves.forEach((r) => take(r, r));
  if (!raw.length) raw.push({ id: "empty", s: { kind: "box", tone: "lo", axis: "+z" }, box: [-5, -5, 0, 5, 5, 1], keys: null });
  const lo = [0, 1, 2].map((k) => Math.min(...raw.map((r) => r.box[k])));
  const hi = [0, 1, 2].map((k) => Math.max(...raw.map((r) => r.box[k + 3])));
  const c = [-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]];

  for (const r of raw) {
    const w = shift(r.box, c), lit = !!r.keys;
    if (r.keys) movers[r.id] = { id: r.id, keys: r.keys };
    const it = { id: r.id, box: w, mover: r.keys ? r.id : undefined, lit };
    const s = r.s;
    if (s.kind === "box") {
      it.draw = (P) => {
        const thin = Math.min(w[3] - w[0], w[4] - w[1], w[5] - w[2]);
        const rr = Math.max(0, Math.min(0.6, thin / 2 - 0.08));
        return K.solidSvg(K.slabOf({ x: w[0], y: w[1], w: w[3] - w[0], d: w[4] - w[1], r: rr }, w[2], w[5] - w[2], P, 2, 0), { tone: s.tone, lit, crease: lit ? "lo" : "faint" });
      };
    } else {
      // Round parts: the posed axis picks the long direction of the posed box.
      const A = mul(m, { "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0], "-y": [0, -1, 0], "+z": [0, 0, 1], "-z": [0, 0, -1] }[s.axis] ?? [0, 0, 1]);
      const ax = A.findIndex((v) => Math.abs(v) > 0.5), sg = Math.sign(A[ax]);
      const O = [0, 1, 2].map((k) => (w[k] + w[k + 3]) / 2);
      const len = w[ax + 3] - w[ax];
      const r0 = Math.max(0.3, Math.min(...[0, 1, 2].filter((k) => k !== ax).map((k) => (w[k + 3] - w[k]) / 2)));
      if (s.kind === "rod") {
        const F = G.frameAlong(O, A);
        it.draw = (P) => K.solidSvg(G.disc(-len / 2, len / 2, r0, F, P, { bevel: Math.min(0.5, r0 / 4) }), { tone: s.tone, lit, crease: "faint" });
      } else {
        // Screw (the demo's pin): head at the end the axis points to, shank behind it, clipped so it sinks into the hole.
        const hh = Math.max(0.5, Math.min(len * 0.25, r0 * 0.7));
        const Oh = [...O]; Oh[ax] += sg * (len / 2 - hh);
        const F = G.frameAlong(Oh, A), shank = [r0 * 0.5, len - hh];
        it.hold = true;
        it.draw = (P, V) => {
          const pad = 0.35 / G.scaleOf(P);
          const ring = (q) => Array.from({ length: 32 }, (_, i) => K.iso(G.pointOf(F, q, shank[0] + pad, (i / 32) * Math.PI * 2), P));
          const clip = K.pathOf(G.hullOf([...ring(0), ...ring(80)]), true);
          const cid = `ai${n}-${r.id.replace(/[^a-z0-9]/gi, "")}`;
          const rod = K.solidSvg(G.disc(-shank[1], 0.05, shank[0], F, P), { tone: "hi", lit, crease: "none" });
          const cap = K.solidSvg(G.disc(0, hh, r0, F, P, { bevel: 0.2 }), { tone: "hi", lit, crease: "faint" });
          return `<clipPath id="${cid}"><path data-hold d="${clip}"/></clipPath><g clip-path="url(#${cid})">${rod}</g>${cap}`;
        };
      }
    }
    items.push(it);
  }
  const byLabel = {};
  // Pieces that move together on the same path and touch are one part (a drawer's 8 boxes count once).
  // ponytail: O(n²) union over a step's moving pieces; fine for <100 pieces. The schema should carry part identity instead.
  const mv = raw.filter((r) => r.keys), up = mv.map((_, i) => i);
  const root = (i) => (up[i] === i ? i : (up[i] = root(up[i])));
  const touch = (a, b) => [0, 1, 2].every((k) => a[k] <= b[k + 3] + 2 && b[k] <= a[k + 3] + 2);
  for (let i = 0; i < mv.length; i++) for (let j = i + 1; j < mv.length; j++)
    if (mv[i].label === mv[j].label && JSON.stringify(mv[i].keys) === JSON.stringify(mv[j].keys) && touch(mv[i].box, mv[j].box)) up[root(j)] = root(i);
  mv.forEach((r, i) => { if (root(i) === i) (byLabel[r.label || "零件"] ??= []).push(r.id); });
  for (const [label, ids] of Object.entries(byLabel)) counts.push({ label, ids, total: ids.length, base: 0 });

  // ───────────────────────── the bench under it all (the demo's, unchanged) ─────────────────────────
  const moversList = Object.values(movers);
  const rest = [], reach = [];
  for (const it of items) {
    rest.push(it.box);
    for (const [, d] of it.mover ? movers[it.mover].keys : [[0, [0, 0, 0]]]) reach.push(shift(it.box, d));
  }
  const ground = rest.filter((b) => b[2] < 40);
  const gx0 = Math.min(...ground.map((b) => b[0])), gx1 = Math.max(...ground.map((b) => b[3]));
  const gy0 = Math.min(...ground.map((b) => b[1])), gy1 = Math.max(...ground.map((b) => b[4]));
  const M = 22;
  const mat = { x: gx0 - M, y: gy0 - M, w: gx1 - gx0 + 2 * M, d: gy1 - gy0 + 2 * M + 10, r: 6 };
  const fit = [...K.boxCorners(mat, -12, 0)];
  for (const b of reach) fit.push(...cornersOf(b));
  const duration = Math.max(0.5, ...moversList.map((mv) => mv.keys[mv.keys.length - 1][0]));
  const total = String(DATA.steps.length);

  function matSvg(P) {
    const out = [`<path class="iso-halo" d="${K.haloOf(mat, -12, 12, P)}"/>`];
    for (const [x, y] of K.corners(mat, 16).sort((a, b) => K.depthOf([a[0], a[1], 0], P) - K.depthOf([b[0], b[1], 0], P))) {
      out.push(K.solidSvg(K.cylinder(x, y, 6, -12, 1.4, P, 24), { tone: "lo" }));
      out.push(K.solidSvg(K.cylinder(x, y, 4.6, -10.6, 2.6, P, 24), { tone: "mid" }));
    }
    out.push(K.solidSvg(K.slabOf(mat, -8, 8, P, 8, 1.4), { tone: "lo", crease: "faint" }));
    out.push(K.lineSvg(K.planOutline(K.insetPlan(mat, 5), 0, P), { tone: "faint" }));
    const screws = K.corners(mat, 9);
    out.push(K.lineSvg(screws.map(([x, y]) => K.ring(x, y, 1.9, 0, P, 16)).join(""), { tone: "lo" }));
    out.push(K.dotsSvg(screws.map(([x, y]) => K.iso([x, y, 0], P)), { size: 0.45 }));
    const label = { x: mat.x + mat.w - 54, y: mat.y + mat.d - 15, w: 40, d: 9, r: 1 };
    const strip = { x: mat.x + 14, y: mat.y + mat.d - 13, w: label.x - mat.x - 22, d: 6, r: 1 };
    out.push(K.solidSvg(K.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "faint" }));
    const ticks = K.topTicks(strip.x + 3, strip.x + strip.w - 3, 4, 5, strip.y, 0.6, [2.2, strip.d], P);
    out.push(K.lineSvg(ticks.minor, { tone: "lo" }), K.lineSvg(ticks.major, { tone: "mid" }));
    out.push(K.solidSvg(K.slabOf(label, 0, 0.8, P, 3), { tone: "mid", crease: "none" }));
    out.push(K.lineSvg(K.planOutline(K.insetPlan(label, 1.3), 0.8, P, 3), { tone: "faint" }));
    out.push(K.dotsSvg([K.iso([label.x + 2.6, label.y + label.d / 2, 0.8], P), K.iso([label.x + label.w - 2.6, label.y + label.d / 2, 0.8], P)], { size: 0.42 }));
    out.push(K.faceTextSvg(K.topMatrix([label.x + label.w / 2, label.y + label.d / 2 + 1.6], 0.8, P, "x"), String(n).padStart(2, "0") + " / " + total.padStart(2, "0"), { size: 4.2, tone: "mid", anchor: "middle" }));
    return out.join("");
  }

  return { n, camera, items, movers, counts, duration, fit, mat, matSvg };
}

// ───────────────────────── projection and painter's order (copied from the demo) ─────────────────────────
export function projectionOf(scene, K) {
  return K.fitProjection(scene.fit, VIEW.W, VIEW.H, { pad: 30, azimuth: scene.camera.azimuth, elevation: scene.camera.elevation });
}
export function hullOf(b, K, P) {
  const pts = cornersOf(b).map((p) => K.iso(p, P));
  pts.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const cross = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...pts].reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
export function place(it, scene, t, K, P) {
  const d = it.mover ? offsetAt(scene.movers[it.mover].keys, t) : [0, 0, 0];
  it.cur = it.box.map((v, i) => v + d[i % 3]); it.offset = d;
  it.hull = hullOf(it.cur, K, P);
  const xs = it.hull.map((p) => p[0]), ys = it.hull.map((p) => p[1]);
  it.rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
export function overlaps(a, b, eps = 0.25) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1], ny = p[0] - q[0], len = Math.hypot(nx, ny) || 1;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const v of a) { const d = (v[0] * nx + v[1] * ny) / len; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const v of b) { const d = (v[0] * nx + v[1] * ny) / len; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 <= b0 + eps || b1 <= a0 + eps) return false;
    }
  }
  return true;
}
export function nearer(a, b, V, eps = 1e-6) {
  for (let i = 0; i < 3; i++) {
    if (a[i + 3] <= b[i] + eps) return V[i] > 0 ? 1 : -1;
    if (b[i + 3] <= a[i] + eps) return V[i] > 0 ? -1 : 1;
  }
  return 0;
}
export function edgesOf(list, V, onlyMoving = false) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (onlyMoving && !a.moving && !b.moving) continue;
    if (!onlyMoving && (a.moving || b.moving)) continue;
    if (a.rect[2] <= b.rect[0] || b.rect[2] <= a.rect[0] || a.rect[3] <= b.rect[1] || b.rect[3] <= a.rect[1]) continue;
    if (!overlaps(a.hull, b.hull)) continue;
    const r = nearer(a.cur, b.cur, V);
    if (r > 0) out.push([i, j]); else if (r < 0) out.push([j, i]);
  }
  return out;
}
export function orderOf(list, V, edges) {
  const count = list.length, deps = list.map(() => new Set());
  for (const [i, j] of edges) deps[j].add(i);
  const depth = list.map(({ cur: b }) => ((b[0] + b[3]) / 2) * V[0] + ((b[1] + b[4]) / 2) * V[1] + ((b[2] + b[5]) / 2) * V[2]);
  const done = new Array(count).fill(false), out = [];
  let cycles = 0;
  for (let k = 0; k < count; k++) {
    let pick = -1;
    for (let i = 0; i < count; i++) {
      if (done[i]) continue;
      let ready = true;
      for (const d of deps[i]) if (!done[d]) { ready = false; break; }
      if (ready && (pick < 0 || depth[i] < depth[pick])) pick = i;
    }
    if (pick < 0) { cycles++; for (let i = 0; i < count; i++) if (!done[i] && (pick < 0 || depth[i] < depth[pick])) pick = i; }
    done[pick] = true; out.push(pick);
  }
  return { order: out, cycles };
}
