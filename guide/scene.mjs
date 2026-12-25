// Generic scene renderer: turns a checked AI scene (lib/scene-check.mjs) into the items, movers and counts the
// demo's runtime plays. makeScene, projectionOf, place, edgesOf and orderOf match demo/drawer-cabinet/scene.mjs.
// No imports: Node passes the kit in as K (iso-kit) and G (lathe); the page inlines this file with `export` stripped.

const VIEW = { W: 600, H: 520 };
const MM = 1 / 2.5; // the demo's unit is ~2.5 mm; keeps the bench and the screw heads at the demo's proportions
const AZ = { three_quarter: 52, front: 82, side: 22 };
const TURN = 0.8; // seconds a pose change takes; moves start after it
const HINGE = [0.3, 1.5]; // when a hinge turns, from the step's start (or the turn's end)
const GAP = 40 * MM; // between loose parts in a layout
const REACH = 5000 * MM; // slide offsets are clamped to this
const TOUCH = 2 * MM; // boxes this close touch

// ───────────────────────── small math ─────────────────────────
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// Product frame → world for each pose (rotations about the origin).
const POSE = {
  upright: I3,
  on_left_side: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  on_right_side: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  on_back: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  on_front: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  upside_down: [[1, 0, 0], [0, -1, 0], [0, 0, -1]],
};
const unitOf = (face) => { const u = [0, 0, 0]; u["xyz".indexOf(face[1])] = face[0] === "-" ? -1 : 1; return u; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mul = (m, p) => [dot(m[0], p), dot(m[1], p), dot(m[2], p)];
const mmul = (a, b) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]));
const transpose = (m) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => m[c][r]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// An affine map X: p → X.A·p + X.b. then(X, Y) applies Y first.
const apply = (X, p) => add(mul(X.A, p), X.b);
const then = (X, Y) => ({ A: mmul(X.A, Y.A), b: apply(X, Y.b) });
const cornersOf = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]]);
function boxOf(X, b) {
  const pts = cornersOf(b).map((p) => apply(X, p));
  return [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))).concat([0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]))));
}
const shift = (b, d) => [b[0] + d[0], b[1] + d[1], b[2] + d[2], b[3] + d[0], b[4] + d[1], b[5] + d[2]];
const hullBox = (bs) => [0, 1, 2].map((k) => Math.min(...bs.map((b) => b[k]))).concat([0, 1, 2].map((k) => Math.max(...bs.map((b) => b[k + 3]))));
// The translation that centres boxes on the bench in x and y and stands them on z = 0.
const centreOf = (bs) => { const b = hullBox(bs); return [-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]]; };
const easeInOut = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
// A mover's offset at time t: piecewise between keys [time, [dx, dy, dz]], eased per leg.
function offsetAt(keys, t) {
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
const shareAt = (t0, t1, t) => easeInOut((t - t0) / (t1 - t0));
// Rotation by angle a about the unit axis [x, y, z] (Rodrigues).
function rotation([x, y, z], a) {
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
}
// Axis and angle of a rotation matrix; between two poses the angle is 90°, 120° or 180°.
function axisAngle(R) {
  const angle = Math.acos(clamp((R[0][0] + R[1][1] + R[2][2] - 1) / 2, -1, 1));
  const s = [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]], l = Math.hypot(...s);
  if (l > 1e-6) return { axis: scale(s, 1 / l), angle };
  // 180°: R = 2·a·aᵀ − I, so a_i = √((R_ii + 1) / 2), signed by R_ki against the first non-zero a_k.
  const a = [0, 1, 2].map((i) => Math.sqrt(Math.max(0, (R[i][i] + 1) / 2)));
  const k = a.findIndex((v) => v > 1e-6);
  return { axis: a.map((v, i) => (i === k ? v : Math.sign(R[k][i]) * v)), angle };
}

// A hinge on a box (product units) about one of its 12 edges, from `from` radians to 0 over span.
// Positive angles open the part: its long side turns toward the other face's outward normal.
function hingeOf(b, edge, from, span) {
  const [[i, si], [j, sj]] = edge.match(/[+-][xyz]/g).map((f) => ["xyz".indexOf(f[1]), f[0] === "-" ? -1 : 1]);
  const pv = [0, 0, 0];
  pv[i] = si > 0 ? b[i + 3] : b[i];
  pv[j] = sj > 0 ? b[j + 3] : b[j];
  const e = (k, s) => { const u = [0, 0, 0]; u[k] = s; return u; };
  const axis = b[i + 3] - b[i] >= b[j + 3] - b[j] ? cross(e(i, -si), e(j, sj)) : cross(e(j, -sj), e(i, si));
  return (t) => {
    const H = rotation(axis, from * (1 - shareAt(span[0], span[1], t)));
    return { A: H, b: sub(pv, mul(H, pv)) };
  };
}

// An angle (L) or channel (U) splits into a web opposite its open side and one or two walls on its narrow sides.
// ponytail: the contract gives an angle one open side, so its single wall always goes on the narrow axis's low end.
function piecesOf(s, b) {
  if (s.kind !== "angle" && s.kind !== "channel") return [{ key: "", kind: s.kind, box: b }];
  const a = unitOf(s.axis), ax = a.findIndex((v) => v !== 0), up = a[ax] > 0;
  const ext = [0, 1, 2].map((k) => b[k + 3] - b[k]);
  const w = [0, 1, 2].filter((k) => k !== ax).sort((p, q) => ext[p] - ext[q])[0];
  const th = Math.min(Math.max(MM, 0.02 * Math.min(...ext)), Math.min(...ext) / 2);
  const cut = (c, k, lo, hi) => { const o = c.slice(); o[k] = lo; o[k + 3] = hi; return o; };
  const web = up ? cut(b, ax, b[ax], b[ax] + th) : cut(b, ax, b[ax + 3] - th, b[ax + 3]);
  const tall = up ? cut(b, ax, b[ax] + th, b[ax + 3]) : cut(b, ax, b[ax], b[ax + 3] - th);
  const out = [{ key: ".web", kind: "box", box: web }, { key: ".wall0", kind: "box", box: cut(tall, w, b[w], b[w] + th) }];
  if (s.kind === "channel") out.push({ key: ".wall1", kind: "box", box: cut(tall, w, b[w + 3] - th, b[w + 3]) });
  return out;
}

// A closed slot on a face: centre c, extent du along axis u and dv along axis v, corners cut by k (the demo's).
function slotPts(c, u, du, v, dv, k = 0.4) {
  const at = (a, b) => { const p = [...c]; p[u] += a; p[v] += b; return p; };
  const hu = du / 2, hv = dv / 2, kk = Math.min(k, hu * 0.6, hv * 0.6);
  return [at(-hu + kk, -hv), at(hu - kk, -hv), at(hu, -hv + kk), at(hu, hv - kk), at(hu - kk, hv), at(-hu + kk, hv), at(-hu, hv - kk), at(-hu, -hv + kk)];
}

// ───────────────────────── the guide ─────────────────────────
export function makeGuide(scene) {
  const STEPS = scene.steps.map((s) => ({ n: s.n, printed: s.printed, title: s.title, text: s.text, tip: s.tip, uses: s.uses.map(({ code, qty }) => ({ code, qty })) }));
  const PARTS = scene.parts.map((p) => [p.code, p.name, p.qty]);
  const shapes = new Map(scene.shapes.map((s) => [s.id, s]));
  const everything = scene.shapes.map((s) => ({ shape: s.id, first: 0, last: s.count - 1 }));
  // A step that lists nothing (a "check everything" page) shows the whole product, still.
  const shownOf = (st) => (st.still.length || st.moves.length ? st : { ...st, still: everything, moves: [] });
  const bodyOf = (ranges) => [...new Set(ranges.map((r) => r.shape))].sort().join(" ");

  function makeScene(n, K, G) {
    const st = shownOf(scene.steps[n - 1]);
    const prev = n > 1 ? shownOf(scene.steps[n - 2]) : null;
    const m = POSE[st.pose] ?? I3;
    const camera = { azimuth: AZ[st.view] ?? 52, elevation: 30 };
    // The body turns over when the pose changes and this step starts from what the last one ended with.
    const turning = !!prev && prev.pose !== st.pose && bodyOf([...prev.still, ...prev.moves]) === bodyOf(st.still);
    const t0 = turning ? TURN : 0;

    // Instances in product units, with their own motion (a slide's keys or a hinge) in the product frame.
    const insts = [];
    const take = (r, mv) => {
      const s = shapes.get(r.shape);
      for (let i = r.first; i <= r.last; i++) {
        const it = { id: `${s.id}#${i}`, s, mv, box: [...s.min, ...s.max].map((v, k) => (v + s.step[k % 3] * i) * MM) };
        if (mv) {
          const dt = t0 + (i - r.first) * mv.stagger;
          if (mv.motion === "hinge") {
            it.span = [dt + HINGE[0], dt + HINGE[1]];
            it.hinge = hingeOf(it.box, mv.hinge.edge, (mv.hinge.from_deg * Math.PI) / 180, it.span);
          } else {
            it.keys = [...mv.keys].sort((a, b) => a.t - b.t).map((k) => [k.t + dt, k.d.map((v) => clamp(v * MM, -REACH, REACH))]);
            it.keys.push([it.keys[it.keys.length - 1][0], [0, 0, 0]]); // checked to end at 0, but sorting by t may reorder
            it.span = [it.keys[0][0], it.keys[it.keys.length - 1][0]];
          }
        }
        insts.push(it);
      }
    };
    st.still.forEach((r) => take(r, null));
    st.moves.forEach((r) => take(r, r));
    const localAt = (it, t) => (it.hinge ? it.hinge(t) : { A: I3, b: it.keys ? offsetAt(it.keys, t) : [0, 0, 0] });

    // Layout: boxes that touch where they're assembled move as a group.
    // The group with the most still volume is the main body and stays; the rest line up beyond it along x.
    // Moving parts that dock into a group travel with it; moving parts that touch nothing are loose.
    const rest = insts.map((it) => boxOf({ A: m, b: [0, 0, 0] }, it.box));
    const up = insts.map((_, i) => i);
    const find = (u, i) => (u[i] === i ? i : (u[i] = find(u, u[i])));
    const root = (i) => find(up, i);
    const touch = (a, b, e = TOUCH) => [0, 1, 2].every((k) => a[k] <= b[k + 3] + e && b[k] <= a[k + 3] + e);
    // ponytail: O(n²) over a step's instances; fine for the few hundred a manual step shows.
    for (let i = 0; i < insts.length; i++) for (let j = i + 1; j < insts.length; j++)
      if (touch(rest[i], rest[j])) up[root(j)] = root(i);
    const groups = new Map();
    insts.forEach((it, i) => {
      if (!groups.has(root(i))) groups.set(root(i), { boxes: [], still: 0, vol: 0, shift: [0, 0, 0] });
      const g = (it.group = groups.get(root(i))), b = rest[i], v = (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);
      g.boxes.push(b); g.vol += v; if (!it.mv) g.still += v;
    });
    if (st.layout !== "in_place" && groups.size > 1) {
      const list = [...groups.values()].map((g) => ((g.box = hullBox(g.boxes)), g)).sort((a, b) => a.box[0] - b.box[0]);
      const main = list.reduce((best, g) => (g.still > best.still || (g.still === best.still && g.vol > best.vol) ? g : best));
      let x = main.box[3] + GAP, k = 0;
      for (const g of list) {
        if (g === main) continue;
        k++;
        g.shift = [x - g.box[0], st.layout === "fanned" ? k * GAP : 0, 0];
        x += g.box[3] - g.box[0] + GAP;
      }
    }
    const c = centreOf(insts.map((it, i) => shift(rest[i], it.group.shift)));
    for (const it of insts) it.end = { A: m, b: add(it.group.shift, c) };

    // The pose turn: from the last step's pose, about the body's floor edge on the side it tips toward,
    // sliding as it turns so it lands exactly where this step's layout puts it, and lifted so a flip stays above the floor.
    let worldAt = (it) => it.end;
    if (turning) {
      const m0 = POSE[prev.pose] ?? I3;
      const before = insts.map((it) => boxOf({ A: m0, b: [0, 0, 0] }, it.box));
      const c0 = centreOf(before), body = shift(hullBox(before), c0);
      const liftBox = hullBox([body, ...insts.map((it) => boxOf(then({ A: m0, b: c0 }, localAt(it, 0)), it.box))]);
      const R = mmul(m, transpose(m0)), { axis, angle } = axisAngle(R);
      const h = mul(R, [0, 0, 1]);
      const pivot = [0, 1].map((k) => (h[k] > 1e-6 ? body[k + 3] : h[k] < -1e-6 ? body[k] : (body[k] + body[k + 3]) / 2)).concat(0);
      const arm = sub(c0, pivot);
      const lowAt = (box, M, sz) => Math.min(...cornersOf(box).map((q) => dot(M[2], sub(q, pivot)))) + pivot[2] + sz;
      const endDip = Math.min(0, lowAt(liftBox, R, c[2] - dot(R[2], arm) - pivot[2]));
      worldAt = (it, t) => {
        if (t >= TURN) return it.end;
        const u = shareAt(0, TURN, t), Ru = rotation(axis, angle * u);
        const slide = sub(sub(it.end.b, mul(R, arm)), pivot);
        const lift = Math.max(0, -lowAt(body, Ru, slide[2] * u), endDip * u - lowAt(liftBox, Ru, slide[2] * u));
        return { A: mmul(Ru, m0), b: add(add(mul(Ru, arm), pivot), add(scale(slide, u), [0, 0, lift])) };
      };
    }

    // ───────────────────────── items ─────────────────────────
    const items = [], movers = {}, counts = [];
    // Marks on a piece's faces that lie on the instance's face, measured from that face's min corner and clamped to it.
    function marksSvg(it, b, X, P, V) {
      let out = "";
      for (const mk of it.s.marks) {
        const k = "xyz".indexOf(mk.face[1]), hi = mk.face[0] === "+";
        const plane = hi ? it.box[k + 3] : it.box[k];
        if ((hi ? b[k + 3] : b[k]) !== plane || dot(mul(X.A, unitOf(mk.face)), V) <= 0.02) continue;
        const [u, v] = [0, 1, 2].filter((q) => q !== k);
        const span = (q, at, size) => [clamp(it.box[q] + at * MM, b[q], b[q + 3]), clamp(it.box[q] + (at + size) * MM, b[q], b[q + 3])];
        const [u0, u1] = span(u, mk.at[0], mk.size[0]), [v0, v1] = span(v, mk.at[1], mk.size[1]);
        if (u1 < u0 || v1 < v0) continue;
        const pt = (pu, pv) => { const p = [0, 0, 0]; p[k] = plane; p[u] = pu; p[v] = pv; return p; };
        const rect = (a0, b0, a1, b1) => [pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1)];
        const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, du = u1 - u0, dv = v1 - v0, e = Math.min(du, dv) * 0.15;
        const lines = {
          slot: () => [[slotPts(pt(cu, cv), u, du, v, dv), true]],
          hole: () => [[Array.from({ length: 24 }, (_, i) => pt(cu + (du / 2) * Math.cos((i / 12) * Math.PI), cv + (dv / 2) * Math.sin((i / 12) * Math.PI))), true]],
          outline: () => [[rect(u0, v0, u1, v1), true]],
          recess: () => [[rect(u0, v0, u1, v1), true], [rect(u0 + e, v0 + e, u1 - e, v1 - e), true]],
          fold: () => [[du >= dv ? [pt(u0, cv), pt(u1, cv)] : [pt(cu, v0), pt(cu, v1)], false]],
        }[mk.kind]?.() ?? [];
        const d = lines.map(([pts, closed]) => K.pathOf(pts.map((p) => K.iso(apply(X, p), P)), closed)).join("");
        if (!d) continue;
        out +=`<g class="mark" data-face="${mk.face}">${K.lineSvg(d, { tone: mk.kind === "outline" ? "faint" : "lo" })}</g>`;
      }
      return out;
    }
    // One piece drawn through the map X. flat: X only permutes axes, so a box is the demo's rounded slab.
    function drawPiece(it, pc, X, P, V, o) {
      const tone = it.s.tone, lit = o.lit, b = pc.box;
      if (pc.kind === "box") {
        const inner = marksSvg(it, b, X, P, V), crease = lit ? "lo" : "faint";
        if (o.flat) {
          const w = boxOf(X, b), thin = Math.min(w[3] - w[0], w[4] - w[1], w[5] - w[2]);
          const r = Math.max(0, Math.min(0.6, thin / 2 - 0.08));
          return K.solidSvg(K.slabOf({ x: w[0], y: w[1], w: w[3] - w[0], d: w[4] - w[1], r }, w[2], w[5] - w[2], P, 2, 0), { tone, lit, crease, inner });
        }
        const F = { o: X.b, a: mul(X.A, [0, 0, 1]), u: mul(X.A, [1, 0, 0]), v: mul(X.A, [0, 1, 0]) };
        return K.solidSvg(G.prismOf(F, [[b[0], b[1]], [b[3], b[1]], [b[3], b[4]], [b[0], b[4]]], b[2], b[5], P), { tone, lit, crease, inner });
      }
      // Round parts on their axis: rod and wheel are discs (a wheel short, with a hub), a screw is the demo's pin.
      const a = unitOf(it.s.axis), ax = a.findIndex((v) => v !== 0), A = mul(X.A, a);
      const O = [0, 1, 2].map((k) => (b[k] + b[k + 3]) / 2), len = b[ax + 3] - b[ax];
      const r = Math.max(0.3, Math.min(...[0, 1, 2].filter((k) => k !== ax).map((k) => (b[k + 3] - b[k]) / 2)));
      if (pc.kind !== "screw") {
        const F = G.frameAlong(apply(X, O), A);
        const svg = K.solidSvg(G.disc(-len / 2, len / 2, r, F, P, { bevel: Math.min(0.5, r / 4, len / 4) }), { tone, lit, crease: "faint" });
        const f = G.dot3(F.a, V);
        return pc.kind === "wheel" && Math.abs(f) > 0.1 ? svg + K.lineSvg(G.circleOf(F, (Math.sign(f) * len) / 2, r * 0.45, P, 32), { tone: "mid" }) : svg;
      }
      // Head at the end the axis points to, shank behind it, clipped so it sinks into the hole.
      const hh = Math.min(len / 2, Math.max(0.5, Math.min(len * 0.25, r * 0.7)));
      const Oh = [...O];
      Oh[ax] += a[ax] * (len / 2 - hh);
      const F = G.frameAlong(apply(X, Oh), A), shank = [r * 0.5, len - hh];
      const pad = 0.35 / G.scaleOf(P);
      const ring = (q) => Array.from({ length: 32 }, (_, i) => K.iso(G.pointOf(F, q, shank[0] + pad, (i / 32) * Math.PI * 2), P));
      const clip = K.pathOf(G.hullOf([...ring(0), ...ring(80)]), true);
      const rod = K.solidSvg(G.disc(-shank[1], 0.05, shank[0], F, P), { tone, lit, crease: "none" });
      const cap = K.solidSvg(G.disc(0, hh, r, F, P, { bevel: Math.min(0.2, hh / 3) }), { tone, lit, crease: "faint" });
      return `<clipPath id="${o.cid}"><path data-hold d="${clip}"/></clipPath><g clip-path="url(#${o.cid})">${rod}</g>${cap}`;
    }

    for (const it of insts) {
      const lit = !!it.mv;
      // ponytail: during a pose turn every item is redrawn as a prism each frame for the whole step;
      // if that's too slow on phones, fall back to a fade between the two poses.
      const dyn = turning || !!it.hinge;
      if (it.keys) movers[it.id] = { id: it.id, keys: it.keys.map(([t, d]) => [t, mul(m, d)]) };
      for (const pc of piecesOf(it.s, it.box)) {
        const o = { lit, cid: `g${n}-${items.length}`, flat: !dyn };
        const item = { id: it.id + pc.key, lit };
        if (dyn) {
          const at = (t) => then(worldAt(it, t), localAt(it, t));
          Object.assign(item, { dyn: true, box: boxOf(at(Infinity), pc.box), span: turning ? [0, Math.max(TURN, it.span?.[1] ?? 0)] : it.span, geom: (t) => ({ box: boxOf(at(t), pc.box) }), draw: (P, V, t = Infinity) => drawPiece(it, pc, at(t), P, V, o) });
          if (turning) item.turn = [0, TURN];
        } else {
          Object.assign(item, { box: boxOf(it.end, pc.box), mover: it.keys ? it.id : undefined, hold: pc.kind === "screw", draw: (P, V) => drawPiece(it, pc, it.end, P, V, o) });
        }
        items.push(item);
        it.itemId ??= item.id;
      }
    }

    // Live counts: one per move label, counting physical parts: that label's moving boxes that touch
    // where they're assembled (1 mm) are one part, and each part arrives with its last piece.
    const lk = insts.map((it) => it.mv && JSON.stringify(it.mv.label));
    const part = insts.map((_, i) => i);
    for (let i = 0; i < insts.length; i++) for (let j = i + 1; j < insts.length; j++)
      if (lk[i] && lk[i] === lk[j] && touch(rest[i], rest[j], MM)) part[find(part, j)] = find(part, i);
    const byLabel = new Map();
    insts.forEach((it, i) => {
      if (!it.mv) return;
      if (!byLabel.has(lk[i])) byLabel.set(lk[i], { label: it.mv.label, parts: new Map() });
      const parts = byLabel.get(lk[i]).parts, p = find(part, i), had = parts.get(p);
      if (!had || it.span[1] > had.end) parts.set(p, { id: it.keys ? it.id : it.itemId, end: it.span[1] });
    });
    for (const { label, parts } of byLabel.values()) {
      const ids = [...parts.values()].map((p) => p.id);
      counts.push({ label, ids, total: ids.length, base: 0 });
    }

    // ───────────────────────── the bench under it all (the demo's) ─────────────────────────
    const duration = Math.max(0.5, turning ? TURN : 0, ...insts.map((it) => it.span?.[1] ?? 0));
    const ends = [], reach = [];
    for (const it of items) {
      ends.push(it.box);
      if (it.dyn) for (let i = 0; i <= 8; i++) reach.push(it.geom((i / 8) * duration).box);
      else for (const [, d] of it.mover ? movers[it.mover].keys : [[0, [0, 0, 0]]]) reach.push(shift(it.box, d));
    }
    const ground = ends.filter((b) => b[2] < 40);
    const gx0 = Math.min(...ground.map((b) => b[0])), gx1 = Math.max(...ground.map((b) => b[3]));
    const gy0 = Math.min(...ground.map((b) => b[1])), gy1 = Math.max(...ground.map((b) => b[4]));
    const M = 22;
    const mat = { x: gx0 - M, y: gy0 - M, w: gx1 - gx0 + 2 * M, d: gy1 - gy0 + 2 * M + 10, r: 6 };
    const fit = [...K.boxCorners(mat, -12, 0)];
    for (const b of reach) fit.push(...cornersOf(b));
    const total = String(scene.steps.length).padStart(2, "0");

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
      out.push(K.faceTextSvg(K.topMatrix([label.x + label.w / 2, label.y + label.d / 2 + 1.6], 0.8, P, "x"), String(n).padStart(2, "0") + " / " + total, { size: 4.2, tone: "mid", anchor: "middle" }));
      return out.join("");
    }

    return { n, camera, items, movers, counts, duration, fit, mat, matSvg };
  }

  return { VIEW, STEPS, PARTS, makeScene, projectionOf, place, edgesOf, orderOf };
}

// ───────────────────────── projection and painter's order (the demo's) ─────────────────────────
function projectionOf(sc, K) {
  return K.fitProjection(sc.fit, VIEW.W, VIEW.H, { pad: 30, azimuth: sc.camera.azimuth, elevation: sc.camera.elevation });
}
// Screen hull of a box (projected corners, convex).
function hullOf(b, K, P) {
  const pts = cornersOf(b).map((p) => K.iso(p, P));
  pts.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const crossZ = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && crossZ(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...pts].reverse()) { while (hi.length >= 2 && crossZ(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
// Set an item's current box (at time t) and its screen hull and bounds.
function place(it, sc, t, K, P) {
  if (it.dyn) it.cur = it.geom(t).box;
  else { const d = it.mover ? offsetAt(sc.movers[it.mover].keys, t) : [0, 0, 0]; it.cur = it.box.map((v, i) => v + d[i % 3]); it.offset = d; }
  it.hull = hullOf(it.cur, K, P);
  const xs = it.hull.map((p) => p[0]), ys = it.hull.map((p) => p[1]);
  it.rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// Do two convex screen polygons overlap by more than a sliver?
function overlaps(a, b, eps = 0.25) {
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
// +1 when b is nearer than a (draw a first), −1 when a is nearer, 0 when the boxes don't separate on any axis.
function nearer(a, b, V, eps = 1e-6) {
  for (let i = 0; i < 3; i++) {
    if (a[i + 3] <= b[i] + eps) return V[i] > 0 ? 1 : -1;
    if (b[i + 3] <= a[i] + eps) return V[i] > 0 ? -1 : 1;
  }
  return 0;
}
// Edges [i, j] (draw i before j) between items whose screen shapes overlap. With onlyMoving, pairs of two still items are skipped.
function edgesOf(list, V, onlyMoving = false) {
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
// Back-to-front order: topological over the edges and the items' after/before hints, ties by depth.
function orderOf(list, V, edges) {
  const count = list.length, deps = list.map(() => new Set()), idx = new Map(list.map((it, i) => [it.id, i]));
  for (const [i, j] of edges) deps[j].add(i);
  list.forEach((it, i) => {
    for (const id of it.after ?? []) if (idx.has(id)) { deps[i].add(idx.get(id)); deps[idx.get(id)].delete(i); }
    for (const id of it.before ?? []) if (idx.has(id)) { deps[idx.get(id)].add(i); deps[i].delete(idx.get(id)); }
  });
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
