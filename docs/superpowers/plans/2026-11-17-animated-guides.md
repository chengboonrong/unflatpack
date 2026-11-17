# Animated Guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every guide the service makes is an animated isometric assembly guide in the hand-built demo's style. It is drawn from a scene the AI returns as data.

**Architecture:**
- The model fills a strict scene schema: parts as solids with face marks, assembled positions, and per-step moves.
- The server checks and normalises the scene before the maker is charged for it.
- The browser puts the scene into a generated, self-contained template (`public/guide.html`), which carries the anatomy kit, a generic scene module, the runtime and the CSS.
- The demo's own build stays untouched.

**Tech Stack:** Node 26 ESM, `node:test`, the `vendor/anatomy` kit (iso-kit and lathe), `@anthropic-ai/sdk` 1.7.0, `openai` 7.45.1, and plain browser JS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-17-animated-guides-design.md`. Reference only: `docs/superpowers/specs/2026-11-17-animated-guides-spike/` (spike `schema.mjs`, `scene-generic.mjs`, `live.js`, `build-ai.mjs`). Copy ideas from the spike, never import from it.

## Global Constraints

- The model returns data only. No model-written code ever runs.
- The scene schema must pass both providers' strict structured output: every object has `additionalProperties: false`, and `required` lists every property.
- Every buyer-facing text field is a `{ zh, en }` pair, as in today's guide.
- Never show sizes, brands or materials to the buyer. Sizes in the scene exist only for drawing.
- The step order and part codes are the manual's. Steps are renumbered 1…n by the server, and the printed number is kept as `printed`.
- A rejected scene is refunded through the existing `refund()` path in `handle()`. There is no automatic retry.
- `max_tokens: 64000`, `effort: "high"`, streaming and the server-side fallback stay as today in `convertClaude`.
- The finished guide is one self-contained HTML file. It plays offline and needs no network.
- `npm run demo:build` and `npm run demo:check` keep working, and `demo/drawer-cabinet/` is unchanged.
- Photo limits are unchanged: 12 photos, 2576 px edge, JPEG.
- `npm test` stays green after every task.

## The scene contract (shared by Tasks 1–6)

Field names are fixed here. Enum values are exact.

```
scene = {
  is_manual: bool, title: pair, tools: [pair], warnings: [pair], notes: [pair],
  parts:  [{ code: str, qty: str, name: pair }],
  shapes: [{ id: str, part: str,                       // part = manual part code, "" if none
             kind: "box"|"rod"|"wheel"|"screw"|"angle"|"channel",
             min: [x,y,z], max: [x,y,z],                // mm, instance 0, assembled, axis-aligned bounds
             axis: "+x"|"-x"|"+y"|"-y"|"+z"|"-z",      // rod/wheel/screw: length axis; angle/channel: open side; box: "+z"
             tone: "hi"|"mid"|"lo", count: int, step: [dx,dy,dz],
             marks: [{ kind: "slot"|"hole"|"outline"|"recess"|"fold",
                       face: "+x"|"-x"|"+y"|"-y"|"+z"|"-z",
                       at: [u,v], size: [du,dv] }] }],  // mm from the face's min corner, u/v = the face's two axes in x,y,z order
  steps:  [{ printed: str, title: pair, text: pair, tip: pair,
             uses: [{ code: str, qty: int }],
             pose: "upright"|"on_left_side"|"on_right_side"|"on_back"|"on_front"|"upside_down",
             view: "three_quarter"|"front"|"side",
             layout: "in_place"|"side_by_side"|"row"|"fanned",
             still: [range], moves: [{ ...range, label: pair, stagger: number,
                                       motion: "slide"|"hinge",
                                       keys: [{ t: number, d: [x,y,z] }],                 // slide: d = offset from final, last d = [0,0,0]
                                       hinge: { edge: EDGE, from_deg: number } }] }]    // hinge: start angle, ends at 0
}
range = { shape: str, first: int, last: int }        // instance indexes, inclusive
pair  = { zh: str, en: str }
EDGE  = "-x-y"|"-x+y"|"+x-y"|"+x+y"|"-x-z"|"-x+z"|"+x-z"|"+x+z"|"-y-z"|"-y+z"|"+y-z"|"+y+z"   // the box edge where those two faces meet; the hinge axis is the third axis
```

**One physical part** is all the shapes with the same `part` code and the same instance index. Counts and highlighting use this rule, so no extra field is needed.

**Layout** places loose parts (the `moves` instances, and `still` instances not touching the main body) away from their assembled positions for the whole step:
- `side_by_side`: one physical part next to another along x, 40 mm apart.
- `row`: all of them along x.
- `fanned`: spread diagonally in x and y.
- `in_place`: no change.

## Review Focus

1. **A move or still range pointing past a shape's `count`, or at an unknown shape.** The check rejects it with a reason, and the maker gets a refund, not a broken page. Owned by Task 2.
2. **A manual with sub-steps or a missing page.** `printed` values "3a", "3b", "7"… survive renumbering, and a step with no moves (for example "check everything") renders the assembly still. Owned by Tasks 2 and 3.
3. **A hinge whose edge doesn't fit a flat part** (from_deg 180, or an edge along the thin axis). The renderer draws it without throwing or producing NaN in the SVG. Owned by Task 3.
4. **A pose change between steps of a sub-assembly-only scene** (drawer steps in between cabinet steps). The turn plays only when consecutive steps show the same body. Owned by Task 3.
5. **An English-only reader.** Every buyer-facing string on the guide page switches with the language button, including part names, labels in the live count, and tips. Owned by Task 4.

---

### Task 1: Scene schema and system prompt

**Files:**
- Create: `lib/scene-schema.mjs`
- Test: `lib/scene-schema.test.mjs`

**Interfaces:**
- Produces: `export const SCENE_SCHEMA` (JSON schema object for the contract above) and `export const SCENE_SYSTEM` (string).

- [ ] **Step 1: Write the failing tests.**
  - `test("every object in the schema is strict")`: walk the schema recursively. For every `type: "object"`, assert `additionalProperties === false` and that `required` equals `Object.keys(properties)`.
  - `test("the schema names every contract field")`: assert the `shapes.items.properties` keys equal `["id","part","kind","min","max","axis","tone","count","step","marks"]`. Assert the step keys equal `["printed","title","text","tip","uses","pose","view","layout","still","moves"]`, and the move keys equal `["shape","first","last","label","stagger","motion","keys","hinge"]`. Assert each enum equals the list in the contract exactly.
  - `test("the prompt defines the frame and the hard rules")`: assert `SCENE_SYSTEM` contains `"+y = the front"`, `"z = 0"`, `"side_by_side"`, `"hinge"`, `"never"` (case-insensitive), and `"zh"`.
- [ ] **Step 2:** `npm test`. Expected: FAIL, the module is not found.
- [ ] **Step 3: Write `lib/scene-schema.mjs`.**
  - Build the schema with small helpers (`obj`, `pair`, `V3`), as the spike's `schema.mjs` does.
  - `SCENE_SYSTEM` starts from the spike's `SYSTEM`, with these changes:
    - every text is a zh/en pair (use today's `SYSTEM` in `lib/convert.mjs` for the faithfulness rules, including warnings, tools, notes and `is_manual`);
    - add the marks section: slots, hooks and holes go on the faces they're printed on, an outline for a visible panel edge, a fold line where a sheet bends;
    - add the layout section ("when the drawing shows parts apart before they're joined, use side_by_side or row");
    - add the hinge section (folds and bends use `motion: "hinge"` with the edge they turn about; doors and lids too);
    - the pose rule ("lying on its side means `on_left_side` or `on_right_side`, never `upside_down` unless the drawing shows it upside down");
    - the direction rule ("parts pushed down into holes start above: their first key has positive z");
    - `printed` = the step number as printed, or "" when none is printed;
    - keep each identical part as one shape with `count`/`step`, keep `marks` to what the drawing shows, at most 80 shapes.
- [ ] **Step 4:** `npm test`. Expected: PASS (46 or more tests).
- [ ] **Step 5: Commit.** `git add lib/scene-schema.mjs lib/scene-schema.test.mjs && git commit -m "Add the scene contract and the system prompt for animated guides"`

### Task 2: Scene check and normalisation

**Files:**
- Create: `lib/scene-check.mjs`, `lib/fixtures/mini-scene.json`
- Test: `lib/scene-check.test.mjs`

**Interfaces:**
- Consumes: the contract (Task 1).
- Produces: `export function checkScene(scene) -> { ok: true, scene } | { ok: false, reason: string }`. The returned scene is a deep copy with each step given `n` (1…N), and with all numbers finite. The `reason` is one short English phrase for the log, such as `"step 3 move: shape side_l has 2 instances, asked for 0..5"`.
- Produces: `lib/fixtures/mini-scene.json`, a valid contract scene that Tasks 3–5 test with. It must hold:
  - two side panels (part "1", one shape with count 2, `marks` with one slot and one hole);
  - a shelf (part "2");
  - a door (part "3");
  - four screws (part "A", count 4).
  
  And four steps:
  1. printed "1", layout `side_by_side`, both side panels sliding in;
  2. printed "2a", the shelf sliding in from +y;
  3. printed "2b", the door with `motion: "hinge"`, edge `"-x+y"`, `from_deg: 90`;
  4. printed "", pose `on_back`, screws arriving from above with stagger 0.3.

  Plus a fifth step, printed "", with no moves.

- [ ] **Step 1: Write the failing tests** (`lib/scene-check.test.mjs`).
  - `test("the mini scene passes and steps are numbered 1..n with printed kept")`: `ok === true`, `scene.steps.map(s => s.n)` equals `[1,2,3,4,5]`, and `scene.steps[1].printed === "2a"`.
  - `test("the input is not mutated")`.
  - `test("an unknown shape in a move is rejected")`, `test("a range past count is rejected")`, `test("first > last is rejected")`.
  - `test("min not below max on any axis is rejected")`, `test("a coordinate beyond 5000 mm or NaN is rejected")`.
  - `test("count < 1 or above 200 is rejected")`, `test("more than 80 shapes is rejected")`.
  - `test("a slide whose last key is not [0,0,0] is rejected")`, `test("a hinge from_deg outside -180..180 is rejected")`.
  - `test("no steps, or no step with a move, is rejected")`.
  - `test("is_manual false passes through untouched")`: `ok === true`, with no step checks.
  - Each rejection test asserts `ok === false` and a `reason` matching `/step \d+|shape|steps/`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3: Write `checkScene` and the fixture.** Coordinates are bounded at ±5000 mm and counts at 1–200. The renderer clamps mark positions to their face, so marks are not rejected here.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Check and number AI scenes before a maker sees them"`

### Task 3: Generic scene renderer

**Files:**
- Create: `guide/scene.mjs` (no imports; it runs in Node and inlined in the page)
- Test: `lib/guide-scene.test.mjs`

**Interfaces:**
- Consumes: a checked scene (Task 2), and the kit modules passed in as `K` (`vendor/anatomy/kit/iso-kit.mjs`) and `G` (`vendor/anatomy/kit/lathe.mjs`).
- Produces: `export function makeGuide(scene) -> { VIEW, STEPS, PARTS, makeScene(n, K, G), projectionOf(sc, K), place(it, sc, t, K, P), edgesOf(items, V), orderOf(items, V, edges) }`. The step functions match the demo's signatures in `demo/drawer-cabinet/scene.mjs`, so the runtime can use either. `STEPS[i]` is `{ n, printed, title: pair, text: pair, tip: pair, uses: [{code, qty}] }`, and `PARTS` is `[[code, name: pair, qty]]`. `makeScene` returns `{ items, movers, counts, duration, matSvg(P), camera }`, where `counts[i].label` is a pair.

- [ ] **Step 1: Write the failing tests.** These import the kit and `../guide/scene.mjs`, and use `lib/fixtures/mini-scene.json` through `checkScene`.
  - `test("every step builds and draws at start, middle and end without NaN")`: for each `n`, at `t ∈ {0, duration/2, duration}`, `place` every item, `draw(P, V)` every item, and assert the joined SVG doesn't match `/NaN|undefined/`.
  - `test("marks draw on a facing face only")`: in step 1, the side panel's SVG contains the slot and hole paths (assert the `class="mark"` count is ≥ 2 when the marked face faces the viewer, and 0 for the hidden face).
  - `test("side_by_side separates the two side panels")`: at the end of step 1, the x-ranges of side-panel instances 0 and 1 don't overlap.
  - `test("a hinge item is dynamic and ends at its assembled box")`: in step 3, the door item has `dyn === true`, and its box at `t = duration` equals its assembled bounds within 0.5 mm.
  - `test("a pose change turns the body over the first 0.8 s")`: step 4 (`on_back` after `upright`, same body) has items with a turn span `[0, 0.8]`, and at `t = 0` the body's bounds differ from those at `t = 0.8`.
  - `test("no turn when the shown body changes")`: build a variant of the fixture where step 3 shows only the door (a sub-assembly) and step 4 changes pose. Assert step 4 has no turn span.
  - `test("live counts count physical parts")`: in step 4, the screw count has `total === 4`.
  - `test("a hinge from 180 degrees on a thin edge draws without NaN")` (Review Focus 3).
  - `test("a step with no moves renders the still assembly")` (Review Focus 2): step 5's `movers` is empty and its items draw.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3: Write `guide/scene.mjs`.** Start from the spike's `scene-generic.mjs` and the demo's helpers (`slab`, `round`, `pin`, `hinge`, `offsetAt`, `shareAt`):
  - **Kinds:**
    - `box` → `slab`;
    - `rod` and `wheel` → `round`, with a wheel being a short disc on its axis;
    - `screw` → `pin`;
    - `angle` and `channel` → two or three slabs from the bounds and `axis` (sheet thickness = 2% of the shortest non-zero side, at least 1 mm).
  - **Marks:** draw as kit line work on the face, in the slab's `inner` hook and only when the face's normal points at the viewer:
    - `slot` → the demo's `slotPts`;
    - `hole` → an ellipse path;
    - `outline` → a rectangle;
    - `recess` → a rectangle plus an inset rectangle;
    - `fold` → a line along the rect's long side through its middle.
    
    Each mark gets `class="mark"`. Clamp marks to the face.
  - **Hinge:** generalise the demo's `hinge` to any of the 12 edges by rotating the box's cross-section about the edge's axis (the third axis). Use `G.prismOf` along that axis.
  - **Pose turn:** when a step's pose differs from the previous step's and both steps show the same body (the same set of still shapes, ignoring instance ranges), every item turns from the previous pose to the new one over `[0, 0.8]` s, about the body's floor edge. Draw it with the same rotated-prism path as the hinge. Discs rotate through `G.frameAlong`. Moves start after 0.8 s.

    Add a ponytail comment: the whole-body turn redraws every item as a prism for 0.8 s; if that's too slow on phones, fall back to a fade.
  - **Layout:** as in the contract section.
  - **Camera:** the spike's azimuth table `AZ = { three_quarter: 52, front: 82, side: 22 }`, with elevation 30. Fit to the shown items.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Draw AI scenes in the demo's isometric style: marks, hinges, poses and layouts"`

### Task 4: Guide template, runtime and page

**Files:**
- Create: `guide/live.js`, `guide/guide.css`, `guide/build.mjs`
- Replace (generated): `public/guide.html`
- Modify: `package.json` (add `"guide:build": "node guide/build.mjs"`)
- Test: `lib/guide-template.test.mjs`

**Interfaces:**
- Consumes: `makeGuide` (Task 3), and `kitScript()` from `vendor/anatomy/scripts/inline-kit.mjs`.
- Produces: `public/guide.html` with exactly one `<script type="application/json" id="guide-data">null</script>` (the `MARK` string in `public/app.js`). In the page, `const S = makeGuide(JSON.parse(document.getElementById("guide-data").textContent))`. With `null` data, the page shows "这份教程没有内容。· This guide is empty." as today.
- Produces: `export function templateHtml() -> string` from `guide/build.mjs`, used by the test. Running the file writes `public/guide.html`.

- [ ] **Step 1: Write the failing tests.**
  - `test("the committed template is up to date")`: `templateHtml()` equals the contents of `public/guide.html`.
  - `test("the template has the data slot once and loads no URLs")`: one `MARK`, and no `src="http`, `href="http` or `@import`.
  - `test("the template carries the language toggle")`: it contains `data-c="lang"`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3: Write the runtime and page.**
  - `guide/live.js` starts from the spike's `live.js`. Changes:
    - step count from `S.STEPS.length`;
    - the step buttons, header, step texts, part list (from `S.PARTS`) and count labels are rendered from data with `tx(pair)`;
    - language toggle and `keep("guide-lang")` as in today's `public/guide.html`, with buyer-facing chrome strings in a zh/en table (prev, next, replay, parts, the empty message, the step label "第 n 步" / "Step n", plus `printed` shown when it differs from `n`);
    - keyboard ←/→, Home/End, R/Space;
    - reduced motion shows the end state.
  - `guide/guide.css` starts from `demo/drawer-cabinet/cabinet.css`, plus the language button style from today's `public/guide.html`.
  - `guide/build.mjs` inlines `kitScript()`, the lathe script (as the spike's `build-ai.mjs` does), `guide/scene.mjs` with `export` stripped, `guide/live.js`, the CSS and the digits font from `demo/drawer-cabinet/fonts/`. It uses the kit's `pageHtml`.
- [ ] **Step 4:** `npm run guide:build && npm test && npm run demo:check`. Expected: all pass, and `demo:check` prints "no intersections".
- [ ] **Step 5: Browser check (controller, not the implementer).** Inject `lib/fixtures/mini-scene.json` into the template as `public/app.js` does. Open it in headless Chrome and screenshot steps 1, 3 and 4 in both languages. Confirm there are no console errors and that the language toggle changes every visible string (Review Focus 5).
- [ ] **Step 6: Commit.** `git commit -m "Build the animated guide template from the kit, the scene module and the runtime"`

### Task 5: Wire scenes into the service and the upload page

**Files:**
- Modify: `lib/convert.mjs` (drop `SCHEMA`/`SYSTEM`/`box`; use `SCENE_SCHEMA`/`SCENE_SYSTEM`; run `checkScene` in `handle()`)
- Modify: `lib/convert.test.mjs` (the fake answer becomes `lib/fixtures/mini-scene.json`)
- Modify: `public/app.js` (`build()` injects the scene; delete `crop`, `whiten`, `ink`; update the `h1`/`lead` copy in zh and en)

**Interfaces:**
- Consumes: `SCENE_SCHEMA` and `SCENE_SYSTEM` (Task 1), `checkScene` (Task 2), the template slot (Task 4).
- Produces: `handle()` returns `[200, { guide: <checked scene>, credits }]`. A scene that fails the check is refunded and returns `[502, { error: "failed" }]`, and the log gets `[convert] <user> · scene rejected: <reason> · out <output_tokens>`. `is_manual: false` keeps `[422, { error: "not_manual" }]`.

- [ ] **Step 1: Write the failing tests** in `lib/convert.test.mjs`.
  - Update `"sends the photos at original size with the strict schema"` to assert that the request's schema deep-equals `SCENE_SCHEMA`.
  - `test("a scene that fails the check gives the credit back and logs why")`: the fake returns the mini scene with a move pointing at a missing shape. Expect `[502, { error: "failed" }]`, one refund grant, and a log line matching `/scene rejected: .*out 20/`.
  - Update `"a guide takes one credit and reports the balance"` to expect the checked mini scene, with `steps[i].n` added.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - In `handle()`, after `is_manual`/`steps` and before returning 200: `const c = checkScene(guide); if (!c.ok) { log; await refund(); return [502, { error: "failed" }]; }`.
  - In `app.js`, `build(g)` becomes: fetch `guide.html`, check `MARK`, and inject `JSON.stringify(g).replace(/</g, "\\u003c")`. The `not_manual` check at its call site stays.
  - The new copy:
    - en `h1`: "Turn a paper assembly manual into an animated phone guide";
    - en `lead`: "Photograph each page of the manual and get a guide that works on a phone: every step animated, with the parts going together, words in Chinese and English, and the parts that step needs.";
    - zh: the same meaning, written as a Chinese writer would.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Make every guide an animated guide from a checked AI scene"`

### Task 6: Cabinet tuning script and prompt tuning to 3/3

This task spends AI money. The controller runs it, with `ANTHROPIC_API_KEY` from `.env.local` (never printed). Budget: about $10, roughly 25 runs at about $0.40.

**Files:**
- Create: `scripts/try-cabinet.mjs`
- Modify: `lib/scene-schema.mjs` (prompt wording only, as tuning requires)

**Interfaces:**
- Consumes: `convert()` (`lib/convert.mjs`), `checkScene`, `makeGuide`, `guide/build.mjs`'s `templateHtml()`.
- Produces: `node scripts/try-cabinet.mjs [--runs N]`. For each run it:
  - converts `demo/drawer-cabinet/shots/manual-p{1,2}.png` to JPEG ≤ 2576 px with `sips` into a temp dir;
  - calls `convert()` and `checkScene()`;
  - writes `out/cabinet-run-<i>.html` and `out/cabinet-run-<i>.json` (`out/` is git-ignored; add it to `.gitignore`);
  - prints tokens, seconds, and a PASS/FAIL line per checklist item.
  
  It exits 0 only when every run passes every item.

  `node scripts/try-cabinet.mjs --check <guide.html>` runs the same checklist on the scene inside a downloaded guide, with no AI call.

- [ ] **Step 1: Write the checklist as data checks in the script.** Steps are matched by `printed`.
  - **Step 1, side panels side by side:** the end-state x-ranges of the part "2" instances don't overlap.
  - **Step 4, plugs from above:** every move of a part "E" shape is a slide whose first key has `d[2] > 0`.
  - **Step 6, cabinet on its side:** `pose ∈ {on_left_side, on_right_side}`.
  - **Step 7, a visible fold:** at least one move has `motion === "hinge"`.
  - **Slots and holes on the side panels:** some part "2" shape has a mark of kind `slot` or `hole`.
- [ ] **Step 2:** Run `node scripts/try-cabinet.mjs --runs 1` and look at the HTML. Then tune `SCENE_SYSTEM`, one change per run, and record each run's result in the commit message body. Stop at the budget.
- [ ] **Step 3: Final check.** `node scripts/try-cabinet.mjs --runs 3` must exit 0. If the budget runs out first, stop, and report the failing items to the owner with the run HTML files.
- [ ] **Step 4:** `npm test` passes, since the schema tests still hold.
- [ ] **Step 5: Commit.** `git commit -m "Tune the scene prompt until the cabinet passes 3 of 3"`

### Task 7: End-to-end runs, example guide and README

The controller runs this; it needs the owner to sign in once.

**Files:**
- Replace: `public/example/cabinet.html` (one of the three passing runs below)
- Modify: `README.md` (the example description, the `docs/media/example-guide.png` screenshot, the guide description, and `npm run guide:build`)

- [ ] **Step 1:** Start the server, tunnel and `stripe listen` as on 2026-11-17, with the README `stripe listen` command. Update `PUBLIC_URL` and Supabase's URL settings for the new tunnel.
- [ ] **Step 2:** The owner signs in. Make 3 cabinet guides through the upload page with the shots as JPEGs. Each downloaded guide passes `node scripts/try-cabinet.mjs --check <file>`. The ledger shows 3 spends, and no refunds.
- [ ] **Step 3:** Copy one run's downloaded file to `public/example/cabinet.html`. Screenshot its step 1 to `docs/media/example-guide.png`. Update the README lines that describe the example and the guide.
- [ ] **Step 4:** Open the downloaded file with networking off (`file://` in a fresh headless Chrome profile). It plays.
- [ ] **Step 5: Commit.** `git commit -m "Show an animated example guide and document the guide build"`
