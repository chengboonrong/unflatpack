// The six-drawer cabinet, its parts and the twelve assembly steps of its paper manual.
// No imports: build.mjs (Node) and the page both run it with the kit passed in as K (iso-kit) and G (lathe).

export const VIEW = { W: 600, H: 520 };
const CAM = { azimuth: 52, elevation: 30 };

// Cabinet-local units, 1 ≈ 2.5 mm: x across (+ is the side you see on the right), y depth (+ is the front), z up.
// z = 0 is the underside of the base plates; casters reach 18 below that.
const FIN = 49, FOUT = 55, PNL = 56;
const UPY = [72, 80];
const ZB = 3, ZT = 253, ZTOP = 256;
const RUN = [0, 1, 2, 3, 4, 5].map((i) => Math.round((21 + 38.3 * i) * 10) / 10);
const CASTER = 18;
const CX = 47.5, CY = 72;
const PLUGX = [-42, 42];

// Code, name and the count read off the drawings (the manual's parts list prints none; "" = not shown).
export const PARTS = [
  ["1", "顶板", "1"],
  ["2", "侧板（带滑轨挂孔）", "2"],
  ["3", "柜背板", "1"],
  ["4", "滑轨", "12"],
  ["5", "底座连接架", "2"],
  ["6", "抽屉前板", "6"],
  ["7", "抽屉体", "6"],
  ["8", "抽屉后板", "6"],
  ["A", "拉手", "6"],
  ["B", "圆头螺丝", ""],
  ["C", "脚轮", "4"],
  ["D", "尖尾螺丝", ""],
  ["E", "塑料胶塞", ""],
];

export const STEPS = [
  { title: "把滑轨挂到侧板上", uses: ["2", "4"], qty: { "2": 2, "4": 12 },
    text: "侧板 2 前后两条立边的内侧各有一排挂孔。把滑轨 4 两端的挂钩插进挂孔，再往下压到底卡住。每块侧板装 6 根，两块都要装。",
    tip: "两块侧板上的滑轨要一层一层对齐，抽屉才不会歪。" },
  { title: "装底座连接架", uses: ["2", "5"], qty: { "2": 2, "5": 2 },
    text: "把一块侧板平放，滑轨朝上。两个底座连接架 5 插进侧板底端的前后两角，再把另一块侧板对准连接架的另一端扣上去。",
    tip: "说明书这一步只画了一块侧板，下一步里另一块已经装好；图里把它放在这一步扣上。" },
  { title: "插柜背板", uses: ["3"], qty: { "3": 1 },
    text: "把柜体立起来。柜背板 3 对准两块侧板后边的槽，两边一起从上往下插到底。",
    tip: "说明书画了两个向下的箭头：背板两边要同时往下插，不要歪着进。" },
  { title: "检查卡槽，压入胶塞", uses: ["E"], qty: {},
    text: "看一下四个上角，侧板、背板和底座的挂钩都要完全落进槽里。然后把塑料胶塞 E 从上往下压进底部角上的孔。",
    tip: "图里换成从正面看进柜子。说明书只画了一个角的胶塞，没写数量；图里按四个角各一个画。" },
  { title: "装顶板", uses: ["1"], qty: { "1": 1 },
    text: "顶板 1 放到柜顶，按说明书的箭头先平推到位，再往下压，让侧板顶上的卡舌卡进顶板底面的槽。",
    tip: "压不下去时，检查四个卡舌是不是都对准了槽。" },
  { title: "装脚轮", uses: ["C", "B", "D"], qty: { "C": 4 },
    text: "把柜体放倒侧躺，在底部四个角各装一个脚轮 C，用螺丝拧紧固定。",
    tip: "说明书只画了螺丝刀，没写这里用螺丝 B 还是 D：挑能拧进孔里、拧得紧的那种。地上垫块纸板，免得刮花。" },
  { title: "折抽屉体", uses: ["7"], qty: { "7": 1 },
    text: "抽屉体 7 上有两条折线。沿折线把两边向上折成直角，变成一个 U 形槽。",
    tip: "六个抽屉都照第 7 到第 10 步做。" },
  { title: "装拉手", uses: ["6", "A", "B", "D"], qty: { "6": 1, "A": 1 },
    text: "拉手 A 放在抽屉前板 6 正面，两只脚对准孔位，再从前板背面拧入两颗螺丝。",
    tip: "螺丝从背面进，正面看不到。和第 6 步一样，说明书没写用 B 还是 D，挑拧得紧的那种。" },
  { title: "装抽屉前板", uses: ["6", "7"], qty: { "6": 1, "7": 1 },
    text: "把装好拉手的前板 6 对准抽屉体前端，两侧的挂钩对准侧壁前端的槽，推进去再往下落，卡住就好。",
    tip: "说明书标了 2x：左右两边各有一处挂钩，两处都要卡进去。" },
  { title: "装抽屉后板", uses: ["8", "7"], qty: { "8": 1, "7": 1 },
    text: "后板 8 放进抽屉后端，两边对准侧壁上的倒 U 形槽卡好，再把后端两个角的卡舌向内压弯，锁住后板。",
    tip: "卡舌用手指或螺丝刀柄压弯就行。到这里一个抽屉就装好了，其余五个照做。" },
  { title: "装第一个抽屉", uses: ["6", "7", "8"], qty: { "6": 1, "7": 1, "8": 1 },
    text: "把柜体扶正。抽屉底放在最下面一对滑轨上，对正后平推进去。",
    tip: "说明书从最下面一格开始装。" },
  { title: "装好其余抽屉", uses: ["6", "7", "8"], qty: { "6": 5, "7": 5, "8": 5 },
    text: "其余五个抽屉照同样方法推进去，装好就可以推着走了。",
    tip: "从下往上装比较顺手。装完逐个拉一拉，确认都能顺滑开关。" },
];

// ───────────────────────── small math ─────────────────────────
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// Lying on its left side with the bottom toward the viewer's right: local x → world z, y → y, z → −x.
const LIE = [[0, 0, -1], [0, 1, 0], [1, 0, 0]];
const mul = (m, p) => [0, 1, 2].map((r) => m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2]);
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const ap = (ps, p) => add3(mul(ps.m, p), ps.t);
const pose = (m, t) => ({ m, t });
const X = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
const bx = (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1]];
const cornersOf = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]]);
function boxOf(ps, b) {
  const pts = cornersOf(b).map((p) => ap(ps, p));
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
  const hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
  return [...lo, ...hi];
}
const easeInOut = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

// A mover's offset at time t: piecewise between keys [time, [dx, dy, dz]], eased per leg.
export function offsetAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b] = keys[i];
    if (t <= t1) {
      const [t0, a] = keys[i - 1];
      const u = easeInOut((t - t0) / (t1 - t0));
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
  }
  return keys[keys.length - 1][1];
}
export const shareAt = (t0, t1, t) => easeInOut((t - t0) / (t1 - t0));

// ───────────────────────── the scene builder ─────────────────────────
export function makeScene(n, K, G) {
  const items = [];
  const movers = {};
  const counts = [];
  let camera = CAM;
  const put = (it) => (items.push(it), it);
  const mover = (id, ps, keys) => (movers[id] = { id, keys: keys.map(([t, d]) => [t, mul(ps.m, d)]) }, id);
  const count = (label, ids, { total = ids.length, base = 0 } = {}) => counts.push({ label, ids, total, base });

  // Points on a face, projected; drawn only when the face's outward normal (local) points at the viewer.
  const facing = (ps, nL, V) => { const nw = mul(ps.m, nL); return nw[0] * V[0] + nw[1] * V[1] + nw[2] * V[2] > 0.02; };
  const path3 = (ps, pts, P, closed) => K.pathOf(pts.map((p) => K.iso(ap(ps, p), P)), closed);
  // A closed slot on a face: centre c, extent du along axis u and dv along axis v (local axis indices), corners cut by k.
  function slotPts(c, u, du, v, dv, k = 0.4) {
    const at = (a, b) => { const p = [...c]; p[u] += a; p[v] += b; return p; };
    const hu = du / 2, hv = dv / 2, kk = Math.min(k, hu * 0.6, hv * 0.6);
    return [at(-hu + kk, -hv), at(hu - kk, -hv), at(hu, -hv + kk), at(hu, hv - kk), at(hu - kk, hv), at(-hu + kk, hv), at(-hu, hv - kk), at(-hu, -hv + kk)];
  }
  // An arch slot (∩) on a face: legs along +v from c, width du, height dv, wall t.
  function archPts(c, u, du, v, dv, t) {
    const at = (a, b) => { const p = [...c]; p[u] += a; p[v] += b; return p; };
    const r = du / 2, ri = r - t, top = dv - r, out = [];
    out.push(at(-r, 0));
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; out.push(at(Math.cos(a) * r, top + Math.sin(a) * r)); }
    out.push(at(r, 0), at(ri, 0));
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; out.push(at(Math.cos(a) * ri, top + Math.sin(a) * ri)); }
    out.push(at(-ri, 0));
    return out;
  }

  // A box part. o: { tone, lit, mover, r, bevel, inner(P,V), extra(P,V), after, before, name }
  function slab(id, ps, b, o = {}) {
    const w = boxOf(ps, b);
    return put({ id, box: w, mover: o.mover, lit: !!o.lit, after: o.after, before: o.before, draw: (P, V) => {
      const thin = Math.min(w[3] - w[0], w[4] - w[1], w[5] - w[2]);
      const r = Math.max(0, Math.min(o.r ?? 0.6, thin / 2 - 0.08));
      const paths = K.slabOf({ x: w[0], y: w[1], w: w[3] - w[0], d: w[4] - w[1], r }, w[2], w[5] - w[2], P, 2, o.bevel ?? 0);
      return K.solidSvg(paths, { tone: o.tone ?? "mid", lit: !!o.lit, crease: o.lit ? "lo" : "faint", inner: o.inner ? o.inner(P, V) : "" }) + (o.extra ? o.extra(P, V) : "");
    } });
  }
  // A round part on a local axis (axis-aligned), from s0 to s1 along it.
  function round(id, ps, oL, aL, s0, s1, r, o = {}) {
    const O = ap(ps, oL), A = mul(ps.m, aL), F = G.frameAlong(O, A);
    const ax = A.findIndex((v) => Math.abs(v) > 0.5), sg = Math.sign(A[ax]);
    const lo = [...O].map((v) => v - r), hi = [...O].map((v) => v + r);
    lo[ax] = O[ax] + Math.min(sg * s0, sg * s1); hi[ax] = O[ax] + Math.max(sg * s0, sg * s1);
    return put({ id, box: [...lo, ...hi], mover: o.mover, lit: !!o.lit, after: o.after, before: o.before, draw: (P, V) =>
      K.solidSvg(G.disc(s0, s1, r, F, P, { bevel: o.bevel ?? 0 }), { tone: o.tone ?? "mid", lit: !!o.lit, crease: "faint", inner: o.inner ? o.inner(P, V, F) : "" }) + (o.extra ? o.extra(P, V, F) : "") });
  }
  // A screw or plug: head on the host surface at oL, axis aL pointing out of the hole; the shank is clipped at the hole.
  function pin(id, ps, oL, aL, { head = [1.5, 0.9], shank = [0.75, 4], ...o }) {
    const O = ap(ps, oL), A = mul(ps.m, aL), F = G.frameAlong(O, A);
    const ax = A.findIndex((v) => Math.abs(v) > 0.5), sg = Math.sign(A[ax]);
    const lo = O.map((v) => v - head[0]), hi = O.map((v) => v + head[0]);
    lo[ax] = O[ax] + Math.min(0, sg * head[1]); hi[ax] = O[ax] + Math.max(0, sg * head[1]);
    return put({ id, box: [...lo, ...hi], mover: o.mover, lit: !!o.lit, after: o.after, before: o.before, hold: true, draw: (P, V) => {
      const pad = 0.35 / G.scaleOf(P);
      const ring = (s) => Array.from({ length: 32 }, (_, i) => K.iso(G.pointOf(F, s, shank[0] + pad, (i / 32) * Math.PI * 2), P));
      const clip = K.pathOf(G.hullOf([...ring(0), ...ring(80)]), true);
      const cid = `cab${n}-${id.replace(/[^a-z0-9]/gi, "")}`;
      const rod = K.solidSvg(G.disc(-shank[1], 0.05, shank[0], F, P), { tone: o.tone ?? "hi", lit: !!o.lit, crease: "none" });
      const cap = K.solidSvg(G.disc(0, head[1], head[0], F, P, { bevel: 0.2 }), { tone: o.tone ?? "hi", lit: !!o.lit, crease: "faint" });
      const slotLine = o.slot ? K.lineSvg(K.pathOf([K.iso(G.pointOf(F, head[1], head[0] * 0.62, 0.7), P), K.iso(G.pointOf(F, head[1], head[0] * 0.62, 0.7 + Math.PI), P)]), { tone: "lo" }) : "";
      return `<clipPath id="${cid}"><path data-hold d="${clip}"/></clipPath><g clip-path="url(#${cid})">${rod}</g>${cap}${G.dot3(A, V) > 0.15 ? slotLine : ""}`;
    } });
  }
  // The hole a pin goes into, drawn on its host face.
  const holeSvg = (ps, oL, aL, r, P, V) => {
    const A = mul(ps.m, aL);
    if (A[0] * V[0] + A[1] * V[1] + A[2] * V[2] <= 0.05) return "";
    const F = G.frameAlong(ap(ps, oL), A);
    return `<path class="cab-hole" d="${G.circleOf(F, 0.02, r, P, 24)}"/>`;
  };
  // A plate turning about an axis along local y (translation-only poses): b is its box at the end of the turn.
  function hinge(id, ps, b, pivot, a0, a1, t0, t1, o = {}) {
    const rot = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - pivot[0], dz = z - pivot[1]; return [pivot[0] + dx * c - dz * s, pivot[1] + dx * s + dz * c]; };
    const poly0 = [[b[0], b[2]], [b[3], b[2]], [b[3], b[5]], [b[0], b[5]]];
    const geom = (t) => {
      const a = a0 + (a1 - a0) * shareAt(t0, t1, t);
      const poly = poly0.map(([x, z]) => rot(x, z, a)).map(([x, z]) => [x + ps.t[0], z + ps.t[2]]);
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
      return { a, poly, box: [Math.min(...xs), b[1] + ps.t[1], Math.min(...zs), Math.max(...xs), b[4] + ps.t[1], Math.max(...zs)] };
    };
    const F = { o: [0, 0, 0], a: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] };
    const it = put({ id, box: geom(t1).box, lit: !!o.lit, after: o.after, before: o.before, span: [t0, t1], dyn: true, geom, draw: (P, V, t = t1) => {
      const g = geom(t);
      const svg = K.solidSvg(G.prismOf(F, g.poly, -(b[4] + ps.t[1]), -(b[1] + ps.t[1]), P), { tone: o.tone ?? "hi", lit: !!o.lit, crease: o.lit ? "lo" : "faint" });
      return svg + (o.marks ? o.marks(P, V, (x, z) => { const [rx, rz] = rot(x, z, g.a); return [rx + ps.t[0], rz + ps.t[2]]; }, g.a) : "");
    } });
    return it;
  }

  // ───────────────────────── assemblies ─────────────────────────
  // One side panel (part 2): a steel sheet with flanged posts and bars; s = −1 is the panel whose runners face +x.
  function frame(tag, ps, s, o = {}) {
    const tone = o.tone ?? "mid", lit = o.lit, mv = o.mover;
    for (const f of [1, -1]) {
      const y = X(f, UPY[0], UPY[1]);
      slab(`${tag}.up${f}`, ps, bx(X(s, FIN, FOUT), y, [ZB, ZT]), { tone, lit, mover: mv, r: 0.5, extra: (P, V) => {
        let out = "";
        if (facing(ps, [-s, 0, 0], V)) out += K.lineSvg(RUN.map((z) => path3(ps, slotPts([s * FIN, f * 76, z + 2.6], 1, 1.5, 2, 3.4, 0.5), P, true)).join("") + [ZB + 18, ZT - 14].map((z) => path3(ps, slotPts([s * FIN, f * 76, z], 1, 1.5, 2, 3.4, 0.5), P, true)).join(""), { tone: "lo" });
        return out;
      } });
    }
    for (const [name, z] of [["bot", [ZB, ZB + 8]], ["top", [ZT - 8, ZT]]]) {
      slab(`${tag}.${name}`, ps, bx(X(s, FIN, FOUT), [-UPY[0], UPY[0]], z), { tone, lit, mover: mv, r: 0.5 });
    }
    const x = s * PNL;
    slab(`${tag}.sheet`, ps, bx(X(s, FOUT, PNL), [-80, 80], [ZB, ZT]), { tone: "hi", lit, mover: mv, r: 0.4, extra: (P, V) =>
      facing(ps, [s, 0, 0], V) ? K.lineSvg(path3(ps, [[x, -72, 14], [x, 72, 14], [x, 72, ZT - 10], [x, -72, ZT - 10]], P, true), { tone: "faint" }) + K.dotsSvg([[-76, ZB + 4], [76, ZB + 4], [-76, ZT - 4], [76, ZT - 4]].map(([y, z]) => K.iso(ap(ps, [x, y, z]), P)), { size: 0.45 }) : "" });
  }
  function runners(tag, ps, s, o = {}) {
    RUN.forEach((z, i) => {
      const mv = o.movers ? o.movers[i] : o.mover;
      slab(`${tag}.run${i}h`, ps, bx(X(s, FIN - 6, FIN), [-75, 75], [z - 1.2, z]), { tone: "mid", lit: o.lit, mover: mv, r: 0.3 });
      slab(`${tag}.run${i}v`, ps, bx(X(s, FIN - 1.2, FIN), [-75, 75], [z, z + 6]), { tone: "mid", lit: o.lit, mover: mv, r: 0.3, extra: (P, V) =>
        facing(ps, [-s, 0, 0], V) ? K.dotsSvg([-68, 68].map((y) => K.iso(ap(ps, [s * (FIN - 1.2), y, z + 3]), P)), { size: 0.42 }) : "" });
    });
  }
  // Part 5: the bar between the frames, its two hook arms and the two foot plates the casters screw to. f = +1 front, −1 back.
  function bracket(tag, ps, f, o = {}) {
    const y = X(f, UPY[0], UPY[1]), lit = o.lit, mv = o.mover;
    slab(`${tag}.bar`, ps, bx([-FIN, FIN], y, [ZB, ZB + 8]), { tone: "mid", lit, mover: mv, r: 0.5, extra: (P, V) =>
      PLUGX.map((x) => holeSvg(ps, [x, f * 76, ZB + 8], [0, 0, 1], 1.15, P, V)).join("") });
    for (const s of [1, -1]) {
      slab(`${tag}.arm${s}`, ps, bx(X(s, FIN - 3, FIN), y, [ZB + 8, 19.6]), { tone: "mid", lit, mover: mv, r: 0.4 });
      slab(`${tag}.foot${s}`, ps, bx(X(s, 40, 55), X(f, 64, 80), [0, ZB]), { tone: "mid", lit, mover: mv, r: 0.6 });
    }
  }
  // Part 3: the cabinet's back panel.
  function back(tag, ps, o = {}) {
    slab(tag, ps, bx([-PNL, PNL], [-81, -80], [ZB, ZT]), { tone: "hi", lit: o.lit, mover: o.mover, r: 0.4, extra: (P, V) =>
      facing(ps, [0, 1, 0], V) ? K.lineSvg(path3(ps, [[-46, -80, 14], [46, -80, 14], [46, -80, ZT - 10], [-46, -80, ZT - 10]], P, true), { tone: "faint" }) : "" });
  }
  function top(tag, ps, o = {}) {
    slab(`${tag}`, ps, bx([-57, 57], [-82, 81], [ZT, ZTOP]), { tone: "hi", lit: o.lit, mover: o.mover, r: 1.2, bevel: 0.6, extra: (P, V) =>
      K.lineSvg(path3(ps, slotPts([0, -0.5, ZTOP], 0, 104, 1, 153, 3), P, true), { tone: "faint" }) });
  }
  // The four tabs on the frames' top bars that the top hooks onto.
  function tabs(tag, ps, o = {}) {
    for (const s of [1, -1]) for (const f of [1, -1])
      slab(`${tag}${s}${f}`, ps, bx(X(s, 51, 53), X(f, 56, 62), [ZT, ZT + 2]), { tone: "mid", lit: o.lit, r: 0.3, before: o.before });
  }
  // Part C: a swivel caster under one foot plate.
  function caster(tag, ps, s, f, o = {}) {
    const cx = s * CX, cy = f * CY, mv = o.mover, lit = o.lit;
    slab(`${tag}.plate`, ps, bx([cx - 7.5, cx + 7.5], [cy - 7.5, cy + 7.5], [-1.5, 0]), { tone: "mid", lit, mover: mv, r: 1, extra: (P, V) =>
      facing(ps, [0, 0, -1], V) ? K.dotsSvg([[cx - 6, cy + 6], [cx + 6, cy + 6]].map(([x, y]) => K.iso(ap(ps, [x, y, -1.5]), P)), { size: 0.4 }) + (o.holes ? [-5.4, 5.4].map((d) => holeSvg(ps, [cx + d, cy - 5.4, -1.5], [0, 0, -1], 0.9, P, V)).join("") : "") : "" });
    round(`${tag}.swivel`, ps, [cx, cy, -1.5], [0, 0, -1], 0, 2.1, 3.6, { tone: "mid", lit, mover: mv, bevel: 0.2 });
    slab(`${tag}.fork`, ps, bx([cx - 4.3, cx + 4.3], [cy - 2.5, cy + 8.5], [-4.6, -3.6]), { tone: "mid", lit, mover: mv, r: 1.2 });
    for (const k of [1, -1])
      slab(`${tag}.cheek${k}`, ps, bx(X(k, 2.7, 3.6).map((v) => v + cx), [cy - 1.5, cy + 8.5], [-13.6, -4.6]), { tone: "mid", lit, mover: mv, r: 0.3, extra: (P, V) =>
        facing(ps, [k, 0, 0], V) ? K.solidSvg(G.disc(0, 0.5, 1.1, G.frameAlong(ap(ps, [cx + k * 3.6, cy + 4, -11.5]), mul(ps.m, [k, 0, 0])), P), { tone: "mid", crease: "none" }) : "" });
    round(`${tag}.wheel`, ps, [cx, cy + 4, -11.5], [1, 0, 0], -2.4, 2.4, 6.5, { tone: "lo", lit, mover: mv, bevel: 0.5, extra: (P, V, F) => {
      const sd = G.dot3(F.a, V) > 0 ? 2.4 : -2.4;
      return Math.abs(G.dot3(F.a, V)) > 0.1 ? K.lineSvg(G.circleOf(F, sd, 3.2, P, 32), { tone: "mid" }) + K.dotsSvg([K.iso(G.pointOf(F, sd, 0, 0), P)], { size: 0.5 }) : "";
    } });
  }
  // A drawer (parts 6, 7, 8 and A) with its bottom at zb. o.only / o.skip pick parts; o.movers maps groups to movers.
  function drawer(tag, ps, zb, o = {}) {
    const has = (k) => (!o.only || o.only.includes(k)) && !(o.skip && o.skip.includes(k));
    const lit = (k) => !!o.lit && (o.lit === true || o.lit.includes(k));
    const mv = (k) => o.movers?.[k] ?? o.mover;
    const zm = zb + 18.5;
    if (has("body")) {
      slab(`${tag}.plate`, ps, bx([-47.4, 47.4], [-74, 76], [zb, zb + 1]), { tone: "hi", lit: lit("body"), mover: mv("body"), r: 0.4 });
      for (const s of [1, -1]) {
        if (o.fold) continue;
        slab(`${tag}.wall${s}`, ps, bx(X(s, 46.4, 47.4), [-74, 76], [zb + 1, zb + 27]), { tone: "hi", lit: lit("body"), mover: mv("body"), r: 0.4, extra: (P, V) => wallMarks(ps, s, zb, P, V) });
      }
    }
    if (has("front")) {
      const g = mv("front"), L = lit("front");
      slab(`${tag}.front`, ps, bx([-48.5, 48.5], [76, 80], [zb + 0.5, zb + 36.5]), { tone: "hi", lit: L, mover: g, r: 0.8, bevel: 0.4, extra: (P, V) => {
        if (!facing(ps, [0, 1, 0], V)) return "";
        const panel = K.lineSvg(path3(ps, slotPts([0, 80, zm], 0, 91, 2, 30, 1.5), P, true), { tone: "faint" });
        return panel + [-9, 9].map((x) => holeSvg(ps, [x, 80, zm], [0, 1, 0], 0.9, P, V)).join("");
      } });
      slab(`${tag}.lip`, ps, bx([-46, 46], [68, 76], [zb + 26, zb + 27]), { tone: "hi", lit: L, mover: g, r: 0.3 });
    }
    if (has("handle")) {
      const g = mv("handle"), L = lit("handle");
      for (const s of [1, -1]) slab(`${tag}.leg${s}`, ps, bx(X(s, 8, 10), [80, 84], [zm - 1, zm + 1]), { tone: "hi", lit: L, mover: g, r: 0.5 });
      slab(`${tag}.grip`, ps, bx([-11, 11], [84, 86], [zm - 1.6, zm + 1.6]), { tone: "hi", lit: L, mover: g, r: 0.9, bevel: 0.3 });
    }
    if (has("back")) {
      const g = mv("back"), L = lit("back");
      slab(`${tag}.back`, ps, bx([-46.2, 46.2], [-74, -73], [zb + 1, zb + 27]), { tone: "hi", lit: L, mover: g, r: 0.3 });
      slab(`${tag}.backlip`, ps, bx([-46.2, 46.2], [-73, -67], [zb + 26, zb + 27]), { tone: "hi", lit: L, mover: g, r: 0.3 });
    }
    // The four locking tabs on the walls' top edges: "up" before bending, "bent" after.
    for (const [end, y] of [["f", [70, 74]], ["b", [-72, -68]]]) {
      const state = o.tabs?.[end] ?? (end === "f" ? "none" : "bent");
      if (!has("body") || state === "none" || o.fold) continue;
      for (const s of [1, -1]) {
        const L = lit("tabs" + end), mv2 = mv("body");
        if (state === "bent") slab(`${tag}.tab${end}${s}`, ps, bx(X(s, 42.4, 46.4), y, [zb + 27, zb + 28]), { tone: "hi", lit: L, mover: mv2, r: 0.3 });
        else if (state === "up") slab(`${tag}.tab${end}${s}`, ps, bx(X(s, 46.4, 47.4), y, [zb + 27, zb + 31]), { tone: "hi", lit: L, mover: mv2, r: 0.3 });
        else hinge(`${tag}.tab${end}${s}`, ps, bx(X(s, 42.4, 46.4), y, [zb + 27, zb + 28]), [s * 46.4, zb + 27], -s * Math.PI / 2, 0, state[0], state[1], { lit: L });
      }
    }
  }
  // Slots on a drawer wall's outer face: the ∩ slot the back hooks into, and the small slot under each tab.
  function wallMarks(ps, s, zb, P, V) {
    if (!facing(ps, [s, 0, 0], V)) return "";
    const x = s * 47.4;
    const arch = archPts([x, -70.5, zb + 12], 1, 4.2, 2, 8, 1.3);
    const slots = [[72, zb + 22.5], [-70, zb + 22.5]].map(([y, z]) => slotPts([x, y, z], 1, 3.4, 2, 1.4, 0.4));
    return K.lineSvg([arch, ...slots].map((pts) => path3(ps, pts, P, true)).join(""), { tone: "lo" }) + K.dotsSvg([[x, 60, zb + 4], [x, -60, zb + 4]].map((p) => K.iso(ap(ps, p), P)), { size: 0.4, tone: "lo" });
  }
  // Part E: a plastic plug pressed into a hole at a bottom corner, on a base bar.
  const plug = (id, ps, x, f, o = {}) => pin(id, ps, [x, f * 76, ZB + 8], [0, 0, 1], { head: [2.4, 1.3], shank: [1.05, 5], lit: o.lit, mover: o.mover });
  // The carcass, all at once, with options per group.
  function carcass(ps, o = {}) {
    const g = (k) => o[k] ?? {};
    if (o.has.includes("frames")) { frame("fl", ps, -1, g("frameL")); frame("fr", ps, 1, g("frameR")); runners("rl", ps, -1, g("runL")); runners("rr", ps, 1, g("runR")); }
    if (o.has.includes("base")) { bracket("bf", ps, 1, g("baseF")); bracket("bb", ps, -1, g("baseB")); }
    if (o.has.includes("back")) back("back", ps, g("back"));
    if (o.has.includes("tabs")) tabs("tt", ps, g("tabs"));
    if (o.has.includes("top")) top("top", ps, g("top"));
    if (o.has.includes("plugs")) for (const f of [1, -1]) for (const x of PLUGX) plug(`plug${x}${f}`, ps, x, f, g("plugs"));
    if (o.has.includes("casters")) for (const s of [1, -1]) for (const f of [1, -1]) caster(`c${s}${f}`, ps, s, f, g("casters"));
  }

  // ───────────────────────── the twelve steps ─────────────────────────
  const STAND = pose(I3, [0, 0, 0]);
  const ROLL = pose(I3, [0, 0, CASTER]);
  const ON_SIDE = pose(LIE, [126, 0, 57]);
  const ALL = ["frames", "base", "back", "plugs", "top"];

  if (n === 1) {
    const ms = [];
    for (const [tag, dy] of [["a", -92], ["b", 92]]) {
      const ps = pose(I3, [52, dy, -ZB]);
      frame(`f${tag}`, ps, -1);
      const ids = RUN.map((_, i) => { const t0 = 0.3 + i * 0.42 + (tag === "b" ? 0.12 : 0); return mover(`r${tag}${i}`, ps, [[t0, [16, 0, 16]], [t0 + 0.6, [0, 0, 6]], [t0 + 1.0, [0, 0, 0]]]); });
      runners(`r${tag}`, ps, -1, { lit: true, movers: ids });
      ms.push(...ids);
    }
    count("滑轨", ms);
  }
  if (n === 2) {
    const ps = pose(LIE, [126, 0, 55]);
    frame("fl", ps, -1); runners("rl", ps, -1);
    const bf = mover("bf", ps, [[0.3, [36, 0, 0]], [1.3, [0, 0, 0]]]);
    const bb = mover("bb", ps, [[0.75, [36, 0, 0]], [1.75, [0, 0, 0]]]);
    const fr = mover("fr", ps, [[1.9, [74, 0, 0]], [3.2, [0, 0, 0]]]);
    bracket("bf", ps, 1, { lit: true, mover: bf }); bracket("bb", ps, -1, { lit: true, mover: bb });
    frame("fr", ps, 1, { lit: true, mover: fr }); runners("rr", ps, 1, { lit: true, mover: fr });
    count("底座", [bf, bb]); count("侧板", [fr]);
  }
  if (n === 3) {
    const id = mover("bk", STAND, [[0.3, [0, 0, 110]], [1.9, [0, 0, 0]]]);
    carcass(STAND, { has: ["frames", "base"] });
    back("back", STAND, { lit: true, mover: id });
    count("背板", [id]);
  }
  if (n === 4) {
    camera = { azimuth: 82, elevation: 34 };
    carcass(STAND, { has: ["frames", "base", "back"] });
    const ids = [];
    for (const f of [-1, 1]) for (const x of PLUGX) {
      const t0 = 0.4 + ids.length * 0.4, id = mover(`e${x}${f}`, STAND, [[t0, [0, 0, 26]], [t0 + 0.7, [0, 0, 5]], [t0 + 1.1, [0, 0, 0]]]);
      plug(`plug${x}${f}`, STAND, x, f, { lit: true, mover: id });
      ids.push(id);
    }
    count("胶塞", ids);
  }
  if (n === 5) {
    carcass(STAND, { has: ["frames", "base", "back", "plugs", "tabs"], tabs: { before: ["top"] } });
    const id = mover("top", STAND, [[0.3, [0, 30, 60]], [1.3, [0, 30, 8]], [2.0, [0, 0, 8]], [2.6, [0, 0, 0]]]);
    top("top", STAND, { lit: true, mover: id });
    count("顶板", [id]);
  }
  if (n === 6) {
    carcass(ON_SIDE, { has: ALL });
    const cs = [], ss = [];
    let i = 0;
    for (const s of [1, -1]) for (const f of [1, -1]) {
      const t0 = 0.3 + i * 0.32, id = mover(`c${s}${f}`, ON_SIDE, [[t0, [0, 0, -34]], [t0 + 1.0, [0, 0, 0]]]);
      caster(`c${s}${f}`, ON_SIDE, s, f, { lit: true, mover: id, holes: true });
      cs.push(id);
      [-5.4, 5.4].forEach((d, j) => {
        const t1 = 1.9 + (i * 2 + j) * 0.2, sid = mover(`s${s}${f}${j}`, ON_SIDE, [[t1, [0, 0, -16]], [t1 + 0.5, [0, 0, -3]], [t1 + 0.9, [0, 0, 0]]]);
        pin(`sc${s}${f}${j}`, ON_SIDE, [s * CX + d, f * CY - 5.4, -1.5], [0, 0, -1], { head: [1.4, 0.9], shank: [0.7, 4.5], lit: true, slot: true, mover: sid });
        ss.push(sid);
      });
      i++;
    }
    count("脚轮", cs); count("螺丝", ss);
  }
  if (n === 7) {
    const ps = pose(I3, [0, 0, 0]);
    slab("d.plate", ps, bx([-47.4, 47.4], [-74, 76], [0, 1]), { tone: "hi", lit: true, r: 0.4, extra: (P, V) => K.lineSvg([-46.9, 46.9].map((x) => path3(ps, [[x, -74, 1], [x, 76, 1]], P)).join(""), { tone: "faint" }) });
    const ids = [];
    for (const [s, t0] of [[-1, 0.4], [1, 1.25]]) {
      const pivot = [s * 47.1, 0.5], a0 = s * -Math.PI / 2, span = [t0, t0 + 1.25];
      const marks = (P, V, rot, a) => {
        const nx = s * Math.cos(a), nz = s * Math.sin(a);
        if (nx * V[0] + nz * V[2] <= 0.02) return "";
        const onWall = (pts) => K.pathOf(pts.map(([y, z]) => { const [x2, z2] = rot(s * 47.4, z); return K.iso([x2, y, z2], P); }), true);
        const arch = archPts([0, -70.5, 12], 1, 4.2, 2, 8, 1.3).map((p) => [p[1], p[2]]);
        const slots = [[72, 22.5], [-70, 22.5]].map(([y, z]) => slotPts([0, y, z], 1, 3.4, 2, 1.4, 0.4).map((p) => [p[1], p[2]]));
        return K.lineSvg([arch, ...slots].map(onWall).join(""), { tone: "lo" });
      };
      hinge(`d.wall${s}`, ps, bx(X(s, 46.4, 47.4), [-74, 76], [1, 27]), pivot, a0, 0, span[0], span[1], { lit: true, marks, after: ["d.plate"] });
      for (const [end, y] of [["b", [-72, -68]]])
        hinge(`d.tab${end}${s}`, ps, bx(X(s, 46.4, 47.4), y, [27, 31]), pivot, a0, 0, span[0], span[1], { lit: true, after: ["d.plate", `d.wall${s}`] });
      ids.push(`d.wall${s}`);
    }
    count("折边", ids);
  }
  if (n === 8) {
    const ps = pose(I3, [0, -78, 0]);
    drawer("d", ps, -0.5, { only: ["front", "handle"], lit: ["handle"], movers: { handle: mover("h", ps, [[0.3, [0, 30, 0]], [1.4, [0, 0, 0]]]) } });
    const zm = -0.5 + 18.5, ids = [];
    [-9, 9].forEach((x, i) => {
      const t0 = 1.7 + i * 0.35, id = mover(`s${i}`, ps, [[t0, [0, -16, 26]], [t0 + 0.6, [0, -14, 0]], [t0 + 1.1, [0, 0, 0]]]);
      pin(`sc${i}`, ps, [x, 76, zm], [0, -1, 0], { head: [1.4, 0.9], shank: [0.7, 4], lit: true, slot: true, mover: id });
      ids.push(id);
    });
    count("拉手", ["h"]); count("螺丝", ids);
  }
  if (n === 9) {
    const ps = pose(I3, [0, 0, 0]);
    const fr = mover("fr", ps, [[0.3, [0, 42, 6]], [1.5, [0, 0, 6]], [2.1, [0, 0, 0]]]);
    drawer("d", ps, 0, { skip: ["back"], lit: ["front", "handle"], movers: { front: fr, handle: fr }, tabs: { b: "up" } });
    count("前板", [fr]);
  }
  if (n === 10) {
    const ps = pose(I3, [0, 0, 0]);
    const bk = mover("bk", ps, [[0.3, [0, 0, 36]], [1.4, [0, 0, 0]]]);
    drawer("d", ps, 0, { lit: ["back", "tabsb"], movers: { back: bk }, tabs: { b: [1.8, 2.4] } });
    count("后板", [bk]); count("卡舌", ["d.tabb1", "d.tabb-1"]);
  }
  if (n === 11 || n === 12) {
    carcass(ROLL, { has: [...ALL, "casters"] });
    const ids = [];
    RUN.forEach((z, i) => {
      if (n === 11 && i > 0) return;
      const ps = ROLL, t0 = n === 11 ? 0.3 : 0.3 + (i - 1) * 0.55;
      const moving = n === 11 || i > 0;
      const id = moving ? mover(`dw${i}`, ps, [[t0, [0, 150, 0]], [t0 + 1.7, [0, 0, 0]]]) : undefined;
      drawer(`d${i}`, ps, z, { lit: moving, mover: id });
      if (id) ids.push(id);
    });
    count("抽屉", ids, { total: 6, base: n === 11 ? 0 : 1 });
  }

  // ───────────────────────── the bench under it all ─────────────────────────
  const moversList = Object.values(movers);
  const shift = (b, d) => [b[0] + d[0], b[1] + d[1], b[2] + d[2], b[3] + d[0], b[4] + d[1], b[5] + d[2]];
  const rest = [], reach = [];
  for (const it of items) {
    if (it.dyn) { const a = it.geom(it.span[0]).box, b = it.geom(it.span[1]).box; rest.push(a, b); reach.push(a, b); continue; }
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
  const duration = Math.max(0.5, ...moversList.map((m) => m.keys[m.keys.length - 1][0]), ...items.filter((it) => it.dyn).map((it) => it.span[1]));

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
    out.push(K.faceTextSvg(K.topMatrix([label.x + label.w / 2, label.y + label.d / 2 + 1.6], 0.8, P, "x"), String(n).padStart(2, "0") + " / 12", { size: 4.2, tone: "mid", anchor: "middle" }));
    return out.join("");
  }

  return { n, camera, items, movers, counts, duration, fit, mat, matSvg };
}

// ───────────────────────── projection and painter's order (shared) ─────────────────────────
export function projectionOf(scene, K) {
  return K.fitProjection(scene.fit, VIEW.W, VIEW.H, { pad: 30, azimuth: scene.camera.azimuth, elevation: scene.camera.elevation });
}

// Screen hull of a box (projected corners, convex).
export function hullOf(b, K, P) {
  const pts = cornersOf(b).map((p) => K.iso(p, P));
  pts.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const cross = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...pts].reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
// Set an item's current box (at time t) and its screen hull and bounds.
export function place(it, scene, t, K, P) {
  if (it.dyn) it.cur = it.geom(t).box;
  else { const d = it.mover ? offsetAt(scene.movers[it.mover].keys, t) : [0, 0, 0]; it.cur = it.box.map((v, i) => v + d[i % 3]); it.offset = d; }
  it.hull = hullOf(it.cur, K, P);
  const xs = it.hull.map((p) => p[0]), ys = it.hull.map((p) => p[1]);
  it.rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// Do two convex screen polygons overlap by more than a sliver?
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
// +1 when b is nearer than a (draw a first), −1 when a is nearer, 0 when the boxes don't separate on any axis.
export function nearer(a, b, V, eps = 1e-6) {
  for (let i = 0; i < 3; i++) {
    if (a[i + 3] <= b[i] + eps) return V[i] > 0 ? 1 : -1;
    if (b[i + 3] <= a[i] + eps) return V[i] > 0 ? -1 : 1;
  }
  return 0;
}
// Edges [i, j] (draw i before j) between items whose screen shapes overlap. With onlyMoving, pairs of two still items are skipped.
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
// Back-to-front order: topological over the edges and the items' after/before hints, ties by depth.
export function orderOf(list, V, edges) {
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
