# Animated guides: design

Date: 2026-11-17. Branch `animated-guides`, built on `paid-web` (PR #3).

## Intent

Every guide the service makes should look like the hand-built demo (`public/demo/cabinet.html`): each step is a short animation of isometric line drawings of the real parts going together, with the step's title, instruction and tip beside it. The owner sells the animation, so a guide made of photo crops is no longer the product. Buyers still upload phone photos of a paper flat-pack manual and spend one credit per guide (the credit flow in `paid-web` doesn't change).

## What the spike showed (2026-11-17)

One Opus call on the demo cabinet's two manual photos, with a scene contract like the one below, gave a usable 12-step scene on the first try. The demo's renderer, page and controls played it with small changes. The spike's sources are kept for reference in `2026-11-17-animated-guides-spike/`; they are throwaway code, not a starting branch.

- **Right:** step order and part codes match the manual, and the parts end in the right places. Proportions are right, as are the main moves (the back panel drops in, the top slides on, the drawers slide in one by one). The texts are faithful and say where the manual is unclear.
- **Wrong:** every part was a plain slab, and nothing could fold or hinge. Some layouts and poses were wrong:
  - step 1 stacked the side panels so one hid the other;
  - step 6 turned the cabinet upside down instead of onto its side;
  - step 4's plugs came up from under the floor.
- **Cost:** `claude-opus-5-5`, 155 s, 7,930 tokens in and 18,021 out (6,884 of them thinking), about $0.39 a guide. The photo-crop guide costs about $0.11 and takes about 50 s.

## Goals

- Every successful guide is an animated guide with the demo's look and controls:
  - play once on arrival, then hold; replay and scrub;
  - previous/next, step buttons, and keys ←/→, Home/End, R or Space;
  - a parts list that highlights the current step's parts, and a live count of parts placed;
  - reduced motion shows each step's end state.
- Close the spike's three gaps:
  1. **Surface detail.** Parts carry marks on their faces: slots, holes, outlines, flanges, recesses, folds. These are drawn as line work in the kit's style.
  2. **More motion than sliding.** Parts can hinge or fold about an edge, and the whole assembly can be set to a pose between steps (upright, on its side, on its back, upside down), with an animated turn rather than a jump.
  3. **Part identity and staging.** The contract says which pieces make up one part (for counts and highlighting). It also says how loose parts are laid out, from a short list (in place, side by side, in a row, fanned), instead of free offsets the model ignores.
- Every scene is checked on the server before the maker sees it. A scene that fails the check is refunded, as a failed guide is today.
- The finished guide is still one self-contained HTML file (kit and runtime inlined, no network), downloadable as today.
- Bilingual like today's guide: every text field is a zh/en pair, and the guide page switches language as `guide.html` does.

## Non-goals

- Demo-level hand modelling (the demo's arch slots, lathe-turned screws, exact hook shapes). Plainer parts are accepted if every step is correct and readable.
- Keeping the photo-crop guide as an option or fallback.
- Changing credits, Stripe, sign-in or the daily cap.
- Editing a guide after it is made.

## Anti-goals (a failure even if it runs)

- An animation that shows a part going in the wrong way round, in the wrong place, or in the wrong order. That is worse than no picture. When the model can't tell, the step's tip must say so, as it does today.
- Running code the model wrote. The model returns data only. The page's code is ours.
- Stating dimensions, brands or materials the manual doesn't show. Sizes in the scene are only for drawing and are never shown to the buyer.

## Constraints

- Both AI providers stay (`AI_PROVIDER=claude|openai`). The scene contract must fit both structured-output formats (strict JSON schema: every property required, no `additionalProperties`). OpenAI is untested on scenes (see Acceptance).
- Hosts must allow long requests already (README, "Run on a host"). A scene takes about 2.5 minutes, longer for big manuals. That fits the existing rule, so nothing new is needed.
- The drawing kit is `vendor/anatomy` (MIT) and stays the only drawing code. The demo's own build (`demo/drawer-cabinet/`) must keep working unchanged.
- Photo limits (12 photos, 2576 px edge, JPEG) are unchanged.

## Approaches (owner picked A)

- **A. The model returns a scene as data; our renderer draws it.** *(picked)* Safe, checkable and consistent, and it reuses the demo's kit, runtime and page. It costs detail: parts are built from a fixed set of solids and face marks.
- **B. The model writes scene code, like `scene.mjs`.** Most detail in principle. Dropped: it runs model-written code in buyers' browsers, breaks often, can't be checked, and needs very long, expensive answers.
- **C. Animated overlays (arrows, highlights) on the photo crops.** Dropped: cheap, but not the demo's look, which is what is being sold.

## Decided

- **Owner:** approach A. A spike first (done). Quality bar: close the three gaps above, then ship, and accept plainer-than-demo parts. The animated guide replaces the photo guide.
- **Where things run:**
  - The model call stays in `lib/convert.mjs`. The schema and system prompt are replaced by the scene contract.
  - The server validates the scene.
  - The browser builds the page, as `app.js` builds the photo guide today: fetch a template, put the scene JSON in its data slot.
  - The template carries the kit, a generic scene module and the runtime, all inlined.
- **The scene contract** (the builder settles exact field names). The spike's `schema.mjs` is the starting shape.
  - `is_manual`, `title`, `tools`, `warnings`, `notes`: as today.
  - `parts`: code, qty and name as today. No photo boxes.
  - `shapes`: one entry per part design. Each has a kind from a fixed list (panel/box, rod/cylinder, disc/wheel, screw/pin, L or U profile), sizes in millimetres, and face marks (slot, hole, outline, flange, recess, fold line), each placed on a named face.
  - `instances`: a shape placed in one shared frame for the assembled product, and the part code it belongs to.
  - `steps`: number, title, text, tip, uses (code and qty), as today. Plus:
    - the group shown: the main assembly, or a sub-assembly such as one drawer;
    - the assembly's pose (from the fixed list);
    - the layout of loose parts (from the fixed list);
    - the moves: which instances, and what motion (slide from a direction and distance, hinge about an edge through an angle, drop, screw in). Each move has an order or timing.
  - Axes, units and the "front" are defined once in the system prompt with a picture-in-words, as the spike's prompt did.
- **Rendering:** a generic scene module that exports the same interface `build.mjs` uses from `scene.mjs` (`VIEW, STEPS, PARTS, makeScene, projectionOf, place, edgesOf, orderOf`). It is built from the spike's `scene-generic.mjs` and the demo's helpers (slab, round, pin, hinge, offsetAt). The demo's `live.js` and `cabinet.css` are generalised from 12 fixed steps and Chinese-only text to any step count and zh/en.
- **The server check** rejects a scene that:
  - references a shape, instance, part code or group that doesn't exist;
  - has a size or position that isn't finite and positive within a sane bound;
  - has no steps, or no step with a move.
  
  A rejected scene is refunded with the existing `not_manual`/`failed` paths. No automatic retry (it would double the cost of a bad answer).
- **Model settings:** same call as today (`effort: high`, streaming, server-side fallback). `max_tokens` stays at 64,000.

## Left to the builder

- Exact field names, enum lists and the system prompt's wording.
- How face marks are drawn with the kit (line work only, or line work plus inset shading).
- The pose-turn animation between steps.
- Splitting `live.js` and `cabinet.css` into a template the build step and the browser both use, and whether `npm run demo:build` reuses it.
- The repo checks for the new code:
  - a validator test with good and bad scenes;
  - a renderer smoke test that builds the spike's `scene.json` in Node and checks every step's end state draws without throwing;
  - the existing `npm test` staying green.

## Acceptance

- `npm test` is green, with the new validator and renderer tests.
- **Cabinet runs (owner, 2026-11-17).** Run the cabinet photos through the real model **3 times**. **All 3** must show:
  - side panels side by side in step 1;
  - plugs going in from above in step 4;
  - the cabinet on its side in step 6;
  - a visible fold in step 7;
  - slots and holes drawn on the side panels.
  
  The final three runs go through the real service end to end, signed in, spending credits. The owner judges one of them next to the demo.
- **Prompt-tuning budget:** about $10 of AI calls (25 runs at about $0.40). A repeatable script runs the cabinet and prints the checklist per run, so tuning doesn't need the browser. If any checklist item is still unreliable when the budget is spent, stop and show the owner before shipping.
- **No cost test on a second manual (owner, 2026-11-17).** Real costs will be measured from the first paying guides. OpenAI is kept working through the same contract, but it is untested on scenes (no key is configured).
- The downloaded guide file plays offline.
- The upload page's "See an example" guide (`public/example/cabinet.html`) is replaced by one of the passing runs. The README's example screenshots are updated to match. (Builder's call, since the photo guide is no longer the product.)

## Calls made without the owner (check these)

- **Steps:** the server numbers steps 1…n itself and keeps the printed step number as a label. Steps without moves (check, tighten, "repeat for the others") are allowed anywhere. A manual with a missing page or sub-steps (3a, 3b) still gets a guide, with a note, as today. This replaces the stricter rule under Decided.
- **A compact contract for big manuals:** identical parts are one row with a count and spacing, not one row per piece. Face marks are short (a kind, a face and 2–4 numbers). That keeps a 12-photo manual well under the 64,000-token output limit. A manual that still runs over is refunded through the existing `failed` path, and the log line records the output tokens.
