import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as K from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { checkScene } from "./scene-check.mjs";
import { makeGuide } from "../guide/scene.mjs";

const MINI = JSON.parse(readFileSync(new URL("./fixtures/mini-scene.json", import.meta.url), "utf8"));
const MM = 1 / 2.5; // the renderer's unit is ~2.5 mm, as in the demo

function guideOf(edit = () => {}) {
  const raw = structuredClone(MINI);
  edit(raw);
  const c = checkScene(raw);
  assert.ok(c.ok, c.reason);
  return makeGuide(c.scene);
}
function build(g, n) {
  const sc = g.makeScene(n, K, G);
  const P = g.projectionOf(sc, K);
  return { sc, P, V: G.viewOf(P) };
}
function svgAt(g, { sc, P, V }, t) {
  for (const it of sc.items) g.place(it, sc, t, K, P);
  return sc.matSvg(P) + sc.items.map((it) => it.draw(P, V, t)).join("");
}
const boundsOf = (items) => [0, 1, 2].map((k) => Math.min(...items.map((it) => it.cur[k]))).concat([0, 1, 2].map((k) => Math.max(...items.map((it) => it.cur[k + 3]))));

test("every step builds and draws at start, middle and end without NaN", () => {
  const g = guideOf();
  assert.equal(g.STEPS.length, 5);
  for (const { n } of g.STEPS) {
    const b = build(g, n);
    assert.ok(b.sc.items.length > 0, `step ${n} has items`);
    for (const t of [0, b.sc.duration / 2, b.sc.duration]) {
      assert.doesNotMatch(svgAt(g, b, t), /NaN|undefined/, `step ${n} at t=${t}`);
    }
  }
});

test("steps and parts carry the scene's pairs and printed numbers", () => {
  const g = guideOf();
  assert.deepEqual(g.STEPS.map((s) => s.printed), ["1", "2a", "2b", "", ""]);
  assert.deepEqual(g.STEPS[0].title, { zh: "放好侧板", en: "Set the side panels" });
  assert.deepEqual(g.STEPS[3].uses, [{ code: "A", qty: 4 }]);
  assert.deepEqual(g.PARTS[0], ["1", { zh: "侧板", en: "Side panel" }, "2"]);
});

test("marks draw on a facing face only", () => {
  const g = guideOf();
  const b = build(g, 1);
  const svg = svgAt(g, b, b.sc.duration);
  // three_quarter: azimuth 52, the viewer is on the +x+y side, so +x faces show and -x faces hide.
  assert.ok((svg.match(/data-face="\+x"/g) ?? []).length >= 2, "slot and hole on the +x face");
  assert.equal((svg.match(/data-face="-x"/g) ?? []).length, 0, "no outline on the hidden -x face");
  assert.equal((svg.match(/class="mark"/g) ?? []).length, (svg.match(/data-face=/g) ?? []).length);
});

test("side_by_side separates the two side panels", () => {
  const g = guideOf();
  const { sc, P } = build(g, 1);
  for (const it of sc.items) g.place(it, sc, sc.duration, K, P);
  const [a, b] = ["side_panel#0", "side_panel#1"].map((id) => sc.items.find((it) => it.id === id).cur);
  assert.ok(a[3] <= b[0] || b[3] <= a[0], "x-ranges don't overlap");
  assert.ok(Math.abs(b[0] - a[3] - 40 * MM) < 0.01, "40 mm apart, not at their assembled 364 mm");
});

test("a hinge item is dynamic and ends at its assembled box", () => {
  const g = guideOf();
  const { sc } = build(g, 3);
  const door = sc.items.find((it) => it.id === "door#0");
  assert.equal(door.dyn, true);
  // The same step with the door already in place gives its assembled box.
  const still = guideOf((s) => { s.steps[2].still.push({ shape: "door", first: 0, last: 0 }); s.steps[2].moves = []; });
  const want = still.makeScene(3, K, G).items.find((it) => it.id === "door#0").box;
  const got = door.geom(sc.duration).box;
  got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.5 * MM, `coordinate ${i}: ${v} vs ${want[i]}`));
  assert.notDeepEqual(door.geom(0).box.map(Math.round), want.map(Math.round), "it starts open");
});

test("a pose change turns the body over the first 0.8 s", () => {
  const g = guideOf();
  const { sc, P } = build(g, 4);
  assert.ok(sc.items.length > 0 && sc.items.every((it) => it.dyn && it.turn?.[0] === 0 && it.turn?.[1] === 0.8));
  const body = sc.items.filter((it) => !it.id.startsWith("screw"));
  for (const it of body) g.place(it, sc, 0, K, P);
  const start = boundsOf(body);
  for (const it of body) g.place(it, sc, 0.8, K, P);
  const end = boundsOf(body);
  assert.ok(start.some((v, i) => Math.abs(v - end[i]) > 1), `${start} vs ${end}`);
  // Moves start after the turn.
  assert.ok(Object.values(sc.movers).every((m) => m.keys[0][0] >= 0.8));
});

test("a flip upside down stays above the floor while it turns", () => {
  const g = guideOf((s) => { s.steps[3].pose = "upside_down"; });
  const { sc, P } = build(g, 4);
  const body = sc.items.filter((it) => !it.id.startsWith("screw"));
  for (const t of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
    for (const it of body) g.place(it, sc, t, K, P);
    assert.ok(boundsOf(body)[2] > -1e-6, `t=${t}: z ${boundsOf(body)[2]}`);
  }
});

test("sliding parts stay above the floor during a pose turn", () => {
  const g = guideOf((s) => {
    s.steps[3].pose = "on_left_side";
    s.steps[3].moves[0].keys = [{ t: 0, d: [0, 0, -200] }, { t: 1, d: [0, 0, 0] }];
  });
  const { sc, P } = build(g, 4);
  for (const t of [0, 0.2, 0.4, 0.6, 0.8, sc.duration]) {
    for (const it of sc.items) g.place(it, sc, t, K, P);
    assert.ok(boundsOf(sc.items)[2] > -1e-6, `t=${t}: z ${boundsOf(sc.items)[2]}`);
  }
});

test("no turn when the shown body changes", () => {
  const g = guideOf((s) => { s.steps[2].still = []; });
  const { sc } = build(g, 4);
  assert.ok(sc.items.every((it) => !it.turn));
});

test("live counts count physical parts", () => {
  const g = guideOf();
  const { sc } = build(g, 4);
  const screws = sc.counts.find((c) => c.label.en === "Screws");
  assert.equal(screws.total, 4);
  assert.equal(new Set(screws.ids).size, 4);
  for (const id of screws.ids) assert.ok(sc.movers[id], `${id} is a mover`);
});

// Step 5 with these moving shapes, all under one label.
const movingOnStep5 = (shapes, en) => guideOf((s) => {
  s.shapes.push(...shapes.map((sh) => ({ part: "", kind: "box", axis: "+z", tone: "mid", count: 1, step: [0, 0, 0], marks: [], ...sh })));
  s.steps[4].moves = shapes.map((sh) => ({
    shape: sh.id, first: 0, last: (sh.count ?? 1) - 1, label: { zh: en, en }, stagger: 0, motion: "slide",
    keys: [{ t: 0, d: [0, 200, 0] }, { t: 1, d: [0, 0, 0] }], hinge: { edge: "-x-y", from_deg: 0 },
  }));
});

test("mirrored side panels, one shape each under one part code, count 2 and separate side by side", () => {
  const g = guideOf((s) => {
    const [a] = s.shapes;
    s.shapes.splice(0, 1, { ...a, id: "side_left", count: 1 }, { ...a, id: "side_right", count: 1, min: [382, 0, 0], max: [400, 300, 600] });
    const mv = s.steps[0].moves[0];
    s.steps[0].moves = [{ ...mv, shape: "side_left", last: 0 }, { ...mv, shape: "side_right", last: 0 }];
    for (const st of s.steps.slice(1, 4)) st.still.splice(0, 1, { shape: "side_left", first: 0, last: 0 }, { shape: "side_right", first: 0, last: 0 });
  });
  const { sc, P } = build(g, 1);
  assert.equal(sc.counts.length, 1);
  assert.equal(sc.counts[0].total, 2);
  for (const it of sc.items) g.place(it, sc, sc.duration, K, P);
  const [a, b] = ["side_left#0", "side_right#0"].map((id) => sc.items.find((it) => it.id === id).cur);
  assert.ok(a[3] <= b[0] || b[3] <= a[0], "x-ranges don't overlap");
});

test("a drawer of three touching pieces under one label counts as one", () => {
  const g = movingOnStep5([
    { id: "drawer_front", part: "D1", min: [40, 0, 40], max: [360, 18, 200] },
    { id: "drawer_side", part: "D2", min: [40, 18, 40], max: [58, 280, 200] },
    { id: "drawer_bottom", part: "D3", min: [58, 18, 40], max: [360, 280, 44] },
  ], "Drawer");
  const { sc } = build(g, 5);
  assert.deepEqual(sc.counts.map((c) => c.total), [1]);
});

test("six rails stacked apart, one shape, count 6", () => {
  const g = movingOnStep5([{ id: "rail", part: "R", count: 6, step: [0, 0, 90], min: [18, 10, 30], max: [30, 290, 40] }], "Rails");
  const { sc } = build(g, 5);
  assert.deepEqual(sc.counts.map((c) => c.total), [6]);
});

test("a hinge from 180 degrees on a thin edge draws without NaN", () => {
  // The door is thin in y; edge +x+z turns it about y, its thin axis.
  const g = guideOf((s) => { s.steps[2].moves[0].hinge = { edge: "+x+z", from_deg: 180 }; });
  const b = build(g, 3);
  for (const f of [0, 0.25, 0.5, 0.75, 1]) assert.doesNotMatch(svgAt(g, b, f * b.sc.duration), /NaN|undefined|Infinity/);
});

test("a step with no moves renders the still assembly", () => {
  const g = guideOf();
  const b = build(g, 5);
  assert.deepEqual(b.sc.movers, {});
  assert.deepEqual(b.sc.counts, []);
  const ids = new Set(b.sc.items.map((it) => it.id));
  for (const id of ["side_panel#0", "side_panel#1", "shelf#0", "door#0", "screw#3"]) assert.ok(ids.has(id), id);
  assert.doesNotMatch(svgAt(g, b, b.sc.duration), /NaN|undefined/);
});

test("angle, channel, rod and wheel kinds draw", () => {
  const g = guideOf((s) => {
    s.shapes.push(
      { id: "rail", part: "", kind: "angle", min: [18, 0, 0], max: [382, 20, 20], axis: "+z", tone: "mid", count: 1, step: [0, 0, 0], marks: [] },
      { id: "bar", part: "", kind: "channel", min: [18, 20, 0], max: [382, 40, 20], axis: "+z", tone: "mid", count: 1, step: [0, 0, 0], marks: [] },
      { id: "dowel", part: "", kind: "rod", min: [100, 50, 0], max: [108, 58, 40], axis: "+z", tone: "lo", count: 1, step: [0, 0, 0], marks: [] },
      { id: "caster", part: "", kind: "wheel", min: [190, 100, 0], max: [200, 140, 40], axis: "+x", tone: "lo", count: 1, step: [0, 0, 0], marks: [] },
    );
    s.steps[4].still = ["rail", "bar", "dowel", "caster"].map((shape) => ({ shape, first: 0, last: 0 }));
  });
  const b = build(g, 5);
  assert.equal(b.sc.items.filter((it) => it.id.startsWith("rail")).length, 2);
  assert.equal(b.sc.items.filter((it) => it.id.startsWith("bar")).length, 3);
  assert.doesNotMatch(svgAt(g, b, 0), /NaN|undefined/);
});
