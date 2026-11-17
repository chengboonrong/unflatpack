import { test } from "node:test";
import assert from "node:assert/strict";
import { checkScene } from "./scene-check.mjs";
import { checklist, sceneFromGuide } from "../scripts/try-cabinet.mjs";

const P = (s) => ({ zh: s, en: s });
const slide = (shape, last, d) => ({
  shape, first: 0, last, label: P(shape), stagger: 0, motion: "slide",
  keys: [{ t: 0, d }, { t: 1, d: [0, 0, 0] }], hinge: { edge: "-x-y", from_deg: 0 },
});
const step = (printed, over = {}) => ({
  printed, title: P(printed), text: P(printed), tip: P(""), uses: [],
  pose: "upright", view: "three_quarter", layout: "in_place", still: [], moves: [], ...over,
});
const mini = () => ({
  is_manual: true, title: P("Cabinet"), tools: [], warnings: [], notes: [],
  parts: [{ code: "2", qty: "2", name: P("Side") }, { code: "E", qty: "4", name: P("Plug") }],
  shapes: [
    { id: "side", part: "2", kind: "box", min: [0, 0, 0], max: [18, 300, 600], axis: "+z", tone: "hi", count: 2, step: [382, 0, 0],
      marks: [{ kind: "slot", face: "+x", at: [100, 280], size: [150, 3] }] },
    { id: "plug", part: "E", kind: "rod", min: [4, 40, 600], max: [14, 50, 612], axis: "+z", tone: "lo", count: 4, step: [0, 70, 0], marks: [] },
  ],
  steps: [
    step("1", { layout: "side_by_side", moves: [slide("side", 1, [0, 0, 300])] }),
    step("4", { moves: [slide("plug", 3, [0, 0, 50])] }),
    step("6", { pose: "on_left_side", still: [{ shape: "side", first: 0, last: 1 }] }),
    step("7", { moves: [{ ...slide("side", 0, [0, 0, 0]), motion: "hinge", hinge: { edge: "+x-y", from_deg: 90 } }] }),
  ],
});
const run = (edit = () => {}) => {
  const raw = mini();
  edit(raw);
  const c = checkScene(raw);
  assert.ok(c.ok, c.reason);
  return checklist(c.scene);
};
const passes = (r) => r.map((x) => x.pass);

test("the mini cabinet passes all five items", () => {
  const r = run();
  assert.equal(r.length, 5);
  assert.deepEqual(passes(r), [true, true, true, true, true], JSON.stringify(r));
});

test("side panels touching fail the side-by-side item", () => {
  const r = run((s) => { s.shapes[0].step = [10, 0, 0]; });
  assert.deepEqual(passes(r), [false, true, true, true, true]);
});

test("two mirrored part 2 shapes, count 1 each, far apart, count as two panels", () => {
  const r = run((s) => {
    const [a] = s.shapes;
    s.shapes.splice(0, 1,
      { ...a, id: "side_left", count: 1 },
      { ...a, id: "side_right", count: 1, min: [382, 0, 0], max: [400, 300, 600] });
    s.steps[0].moves = [slide("side_left", 0, [0, 0, 300]), slide("side_right", 0, [0, 0, 300])];
    s.steps[2].still = [{ shape: "side_left", first: 0, last: 0 }, { shape: "side_right", first: 0, last: 0 }];
    s.steps[3].moves[0].shape = "side_left";
  });
  assert.equal(r[0].pass, true, r[0].why);
});

test("one panel made of two touching shapes counts as one panel", () => {
  const r = run((s) => {
    const [a] = s.shapes;
    s.shapes.splice(0, 1,
      { ...a, id: "sheet", count: 1 },
      { ...a, id: "flange", count: 1, min: [18, 0, 0], max: [40, 300, 20], marks: [] });
    s.steps[0].moves = [slide("sheet", 0, [0, 0, 300]), slide("flange", 0, [0, 0, 300])];
    s.steps[2].still = [{ shape: "sheet", first: 0, last: 0 }, { shape: "flange", first: 0, last: 0 }];
    s.steps[3].moves[0].shape = "sheet";
  });
  assert.equal(r[0].pass, false);
  assert.match(r[0].why, /1 part "2"/);
});

test("plugs sliding up from below fail the from-above item", () => {
  const r = run((s) => { s.steps[1].moves[0].keys[0].d = [0, 0, -50]; });
  assert.deepEqual(passes(r), [true, false, true, true, true]);
});

test("an upright step 6 fails the on-its-side item", () => {
  const r = run((s) => { s.steps[2].pose = "upright"; });
  assert.deepEqual(passes(r), [true, true, false, true, true]);
});

test("no hinge in step 7 fails the fold item", () => {
  const r = run((s) => { s.steps[3].moves[0].motion = "slide"; });
  assert.deepEqual(passes(r), [true, true, true, false, true]);
});

test("no slot or hole on a part 2 shape fails the marks item", () => {
  const r = run((s) => { s.shapes[0].marks[0].kind = "outline"; });
  assert.deepEqual(passes(r), [true, true, true, true, false]);
});

test("a missing step fails its item and says so", () => {
  const r = run((s) => { s.steps[1].printed = "5"; });
  assert.equal(r[1].pass, false);
  assert.match(r[1].why, /no step printed "4"/);
});

test("printed numbers match after trimming", () => {
  const r = run((s) => { s.steps[2].printed = " 6 "; });
  assert.equal(r[2].pass, true);
});

test("a guide's embedded scene, with step numbers added, still passes checkScene", () => {
  const c = checkScene(mini());
  assert.ok(c.ok, c.reason);
  const data = { ...c.scene, steps: c.scene.steps.map((st, i) => ({ ...st, n: i + 1 })) };
  assert.equal(checkScene(data).ok, false);
  const back = checkScene(sceneFromGuide(`<script type="application/json" id="guide-data">${JSON.stringify(data)}</script>`));
  assert.ok(back.ok, back.reason);
  assert.deepEqual(passes(checklist(back.scene)), [true, true, true, true, true]);
});
