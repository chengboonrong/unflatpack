// node check.mjs: every step builds, and no two parts' boxes intersect at rest or mid-motion unless a hint orders them.
import assert from "node:assert/strict";
import * as K from "../../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../../vendor/anatomy/kit/lathe.mjs";
import { makeScene, projectionOf, place, edgesOf, orderOf } from "./scene.mjs";
import { cabinetCues } from "./sound.mjs";

let bad = 0;
for (let n = 1; n <= 12; n++) {
  const sc = makeScene(n, K, G);
  const cues = cabinetCues(sc);
  for (const { clip, start, end } of cues) {
    assert(start >= 0 && start <= sc.duration, `step ${n}: invalid ${clip} onset`);
    if (end !== undefined) assert(start < end && end <= sc.duration, `step ${n}: invalid ${clip} travel`);
  }
  // Consume contacts individually, including the two tabs folding together.
  const hits = cues.filter(c => !c.end).map(c => c.start);
  for (const id of sc.counts.flatMap(c => c.ids)) {
    const arrival = sc.movers[id]?.keys.at(-1)[0] ?? sc.items.find(it => it.id === id).span[1];
    const index = hits.indexOf(arrival);
    assert(index >= 0, `step ${n}: missing contact for ${id}`);
    hits.splice(index, 1);
  }
  const P = projectionOf(sc, K), V = G.viewOf(P);
  for (const it of sc.items) it.draw(P, V);
  const hinted = (a, b) => [a.after, a.before, b.after, b.before].some((l, i) => l?.includes(i < 2 ? b.id : a.id));
  const seen = new Set();
  let cycles = 0;
  for (const f of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const t = f * sc.duration;
    for (const it of sc.items) place(it, sc, t, K, P);
    for (let i = 0; i < sc.items.length; i++) for (let j = i + 1; j < sc.items.length; j++) {
      const a = sc.items[i], b = sc.items[j];
      const inter = [0, 1, 2].every((k) => Math.min(a.cur[k + 3], b.cur[k + 3]) - Math.max(a.cur[k], b.cur[k]) > 0.02);
      const key = a.id + " × " + b.id;
      if (inter && !hinted(a, b) && !seen.has(key)) { seen.add(key); bad++; console.log(`step ${n} t=${t.toFixed(2)}: ${key}`); }
    }
    cycles += orderOf(sc.items, V, edgesOf(sc.items, V)).cycles;
  }
  console.log(`step ${String(n).padStart(2)}: ${sc.items.length} items, ${Object.keys(sc.movers).length} movers, ${sc.duration.toFixed(1)} s, cycles ${cycles}`);
}
console.log(bad ? `${bad} intersecting pairs` : "no intersections");
process.exit(bad ? 1 : 0);
