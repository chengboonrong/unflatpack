import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkScene } from "./scene-check.mjs";

const load = () => JSON.parse(readFileSync(new URL("./fixtures/mini-scene.json", import.meta.url), "utf8"));
const REASON = /step \d+|shape|steps/;

function rejects(mutate) {
  const scene = load();
  mutate(scene);
  const r = checkScene(scene);
  assert.equal(r.ok, false);
  assert.match(r.reason, REASON);
}
const side = (s) => s.shapes.find((x) => x.id === "side_panel");

test("the mini scene passes and steps are numbered 1..n with printed kept", () => {
  const r = checkScene(load());
  assert.equal(r.ok, true);
  assert.deepEqual(r.scene.steps.map((s) => s.n), [1, 2, 3, 4, 5]);
  assert.equal(r.scene.steps[1].printed, "2a");
});

test("the input is not mutated", () => {
  const scene = load();
  const before = JSON.stringify(scene);
  checkScene(scene);
  assert.equal(JSON.stringify(scene), before);
});

test("an unknown shape in a move is rejected", () => rejects((s) => { s.steps[0].moves[0].shape = "nope"; }));
test("a range past count is rejected", () => rejects((s) => { s.steps[0].moves[0].last = 5; }));
test("first > last is rejected", () => rejects((s) => { s.steps[3].moves[0].first = 3; s.steps[3].moves[0].last = 1; }));
test("min not below max on any axis is rejected", () => rejects((s) => { side(s).min[1] = side(s).max[1]; }));
test("a coordinate beyond 5000 mm or NaN is rejected", () => {
  rejects((s) => { side(s).max[2] = 5001; });
  rejects((s) => { side(s).min[0] = NaN; });
});
test("count < 1 or above 200 is rejected", () => {
  rejects((s) => { side(s).count = 0; });
  rejects((s) => { side(s).count = 201; });
});
test("more than 80 shapes is rejected", () => rejects((s) => {
  while (s.shapes.length <= 80) s.shapes.push({ ...s.shapes[1], id: `x${s.shapes.length}` });
}));
test("a slide whose last key is not [0,0,0] is rejected", () => rejects((s) => { s.steps[1].moves[0].keys.at(-1).d = [0, 0, 5]; }));
test("a key t outside 0..30 s is rejected", () => {
  rejects((s) => { s.steps[1].moves[0].keys.at(-1).t = 600; });
  rejects((s) => { s.steps[1].moves[0].keys[0].t = -1; });
});
test("a stagger outside 0..5 s is rejected", () => {
  rejects((s) => { s.steps[3].moves[0].stagger = 5.5; });
  rejects((s) => { s.steps[3].moves[0].stagger = -0.1; });
});
test("a hinge from_deg outside -180..180 is rejected", () => rejects((s) => { s.steps[2].moves[0].hinge.from_deg = 270; }));
test("no steps, or no step with a move, is rejected", () => {
  rejects((s) => { s.steps = []; });
  rejects((s) => { for (const st of s.steps) st.moves = []; });
});
test("vector lengths are checked", () => {
  rejects((s) => { side(s).min = [0, 0]; });
  rejects((s) => { side(s).marks[0].at = [1, 2, 3]; });
});

test("slide ignores the placeholder hinge and hinge ignores keys", () => {
  const scene = load();
  scene.steps[1].moves[0].hinge = { edge: "+x+y", from_deg: 999 };
  scene.steps[2].moves[0].keys = [{ t: 0, d: [1, 2, 3] }];
  assert.equal(checkScene(scene).ok, true);
});

test("is_manual false passes through untouched", () => {
  const scene = { is_manual: false, title: { zh: "", en: "" }, tools: [], warnings: [], notes: [], parts: [], shapes: [], steps: [] };
  const r = checkScene(scene);
  assert.equal(r.ok, true);
  assert.deepEqual(r.scene, scene);
});

function schemaRejects(mutate, reason) {
  const scene = load();
  mutate(scene);
  const r = checkScene(scene);
  assert.equal(r.ok, false);
  assert.equal(r.reason, reason);
}

test("schema: a missing key is named by its path", () => {
  schemaRejects((s) => { delete s.steps[2].moves[0].stagger; }, "schema: steps[2].moves[0].stagger missing");
});

test("schema: an extra key is rejected", () => {
  schemaRejects((s) => { s.title.fr = "x"; }, "schema: title.fr not allowed");
});

test("schema: a wrong enum value is rejected", () => {
  schemaRejects((s) => { s.steps[2].moves[0].motion = "spin"; }, "schema: steps[2].moves[0].motion not one of slide, hinge");
});

test("schema: a string where a number belongs is rejected", () => {
  schemaRejects((s) => { s.shapes[0].min[1] = "5"; }, "schema: shapes[0].min[1] not a number");
});

test("schema: runs before the is_manual early return", () => {
  const r = checkScene({ is_manual: false });
  assert.equal(r.ok, false);
  assert.match(r.reason, /^schema: /);
});

test("schema: extra keys named like prototype members are rejected", () => {
  for (const [extra, name] of [['"__proto__":{}', "__proto__"], ['"constructor":1', "constructor"]]) {
    const json = JSON.stringify(load()).replace(/^\{/, `{${extra},`);
    const r = checkScene(JSON.parse(json));
    assert.equal(r.ok, false);
    assert.equal(r.reason, `schema: ${name} not allowed`);
  }
});
