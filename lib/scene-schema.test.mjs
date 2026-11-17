import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENE_SCHEMA, SCENE_SYSTEM } from "./scene-schema.mjs";

const keys = (o) => Object.keys(o.properties);
const FACES = ["+x", "-x", "+y", "-y", "+z", "-z"];
const shape = SCENE_SCHEMA.properties.shapes.items;
const step = SCENE_SCHEMA.properties.steps.items;
const move = step.properties.moves.items;
const mark = shape.properties.marks.items;

test("every object in the schema is strict", () => {
  let n = 0;
  const walk = (s) => {
    if (!s || typeof s !== "object") return;
    if (s.type === "object") {
      n++;
      assert.equal(s.additionalProperties, false);
      assert.deepEqual(s.required, Object.keys(s.properties));
    }
    Object.values(s.properties ?? {}).forEach(walk);
    walk(s.items);
    (s.anyOf ?? []).forEach(walk);
  };
  walk(SCENE_SCHEMA);
  assert.ok(n > 8);
});

test("the schema names every contract field", () => {
  assert.deepEqual(keys(shape), ["id", "part", "kind", "min", "max", "axis", "tone", "count", "step", "marks"]);
  assert.deepEqual(keys(step), ["printed", "title", "text", "tip", "uses", "pose", "view", "layout", "still", "moves"]);
  assert.deepEqual(keys(move), ["shape", "first", "last", "label", "stagger", "motion", "keys", "hinge"]);
  assert.deepEqual(keys(mark), ["kind", "face", "at", "size"]);
  assert.deepEqual(shape.properties.kind.enum, ["box", "rod", "wheel", "screw", "angle", "channel"]);
  assert.deepEqual(shape.properties.axis.enum, FACES);
  assert.deepEqual(shape.properties.tone.enum, ["hi", "mid", "lo"]);
  assert.deepEqual(mark.properties.kind.enum, ["slot", "hole", "outline", "recess", "fold"]);
  assert.deepEqual(mark.properties.face.enum, FACES);
  assert.deepEqual(step.properties.pose.enum, ["upright", "on_left_side", "on_right_side", "on_back", "on_front", "upside_down"]);
  assert.deepEqual(step.properties.view.enum, ["three_quarter", "front", "side"]);
  assert.deepEqual(step.properties.layout.enum, ["in_place", "side_by_side", "row", "fanned"]);
  assert.deepEqual(move.properties.motion.enum, ["slide", "hinge"]);
  const edges = ["-x-y", "-x+y", "+x-y", "+x+y", "-x-z", "-x+z", "+x-z", "+x+z", "-y-z", "-y+z", "+y-z", "+y+z"];
  assert.deepEqual(move.properties.hinge.properties.edge.enum, edges);
  assert.deepEqual(keys(move.properties.hinge), ["edge", "from_deg"]);
  assert.deepEqual(keys(move.properties.keys.items), ["t", "d"]);
  assert.deepEqual(keys(SCENE_SCHEMA), ["is_manual", "title", "tools", "warnings", "notes", "parts", "shapes", "steps"]);
});

test("the prompt defines the frame and the hard rules", () => {
  for (const s of ["+y = the front", "z = 0", "side_by_side", "hinge", "zh"]) assert.ok(SCENE_SYSTEM.includes(s), s);
  assert.match(SCENE_SYSTEM, /never/i);
});
