# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Buyers of this six-drawer metal rolling cabinet, assembling it at home. A seller publishes the tutorial for anyone who bought the cabinet. The buyer opens it on a phone held in one hand, with the parts and the paper manual on the floor beside them, and follows it step by step. Desktop must still work, but the phone is the primary screen. Readers are ordinary people, not technicians, and read Simplified Chinese.

## Product Purpose
An interactive version of the cabinet's paper assembly manual: the same 12 steps in the same order, each shown as a short animation of the parts going together, with plain instructions and a tip. Success means a buyer assembles the cabinet correctly the first time without having to decode the paper drawings.

## Positioning
Each step is a moving isometric drawing of the real parts, built from one geometry model, and it follows the paper manual exactly: the same order, part numbers 1–8 and letters A–E. It also says plainly where the paper manual is unclear instead of guessing silently.

## Operating Context
- The buyer is kneeling or sitting on the floor among the parts, often with a part or a screwdriver in the other hand.
- They glance between the screen, the parts and the paper manual, and need to find their place again quickly.
- They go back and forth between steps and replay one step several times.
- The page is a single static HTML file, opened from a link or a download, with no server and no network needed.

## Capabilities and Constraints
- Twelve steps, each with:
  - an animation, which plays, replays and scrubs;
  - a title, an instruction and a tip;
  - the parts it uses;
  - a live count of the parts placed.
- Step buttons, previous/next, and keyboard control (←/→, Home/End, R or Space to replay). Each step plays once when you arrive and then holds; nothing advances on its own (owner, 2026-11-10).
- A parts list (1–8, A–E) that highlights the parts of the current step.
- Light theme is the main build; a dark build ships too. Reduced motion shows each step's end state with no animation.
- Built by `node build.mjs` from `scene.mjs` (geometry, steps, texts), `live.js` (runtime), `cabinet.css` and the anatomy kit (`vendor/anatomy`, MIT); it writes `public/demo/cabinet.html` (light) and `public/demo/cabinet-dark.html`.
- The isometric drawing keeps its anatomy-kit style: line work, four-tone shading, one lit accent for the parts being installed, calm motion. The page around it may be redesigned.
- Part counts are counted from the drawings; the manual's parts list prints none. The manual does not say which screw (B or D) goes where, how many plugs or screws there are, or when the second side panel is attached; the tutorial must keep saying so.
- No cabinet dimensions are known; none may be stated.

## Brand Commitments
None known. No brand or model name is confirmed; the page must not invent one.

Visual style: an IKEA-like assembly booklet (owner's words "ikea like style", 2026-11-10), without IKEA's name, logo or blue-and-yellow colours, because the cabinet is not an IKEA product.

## Evidence on Hand
- The paper manual, photographed: `shots/manual-p1.png` (parts list, overview, steps 1–5) and `shots/manual-p2.png` (steps 6–12 and the finished cabinet).
- There are no product photos, dimensions, seller name, warranty or support contact. Do not fabricate any of them.

## Product Principles
- Faithful to the paper manual: same steps, order and part codes; nothing added that the manual does not show, unless it is marked as a tip.
- Honest about gaps: where the manual is unclear, say so in plain words.
- One step at a time: the current step, its parts and its action are always obvious at a glance.
- Usable with one hand on a phone, on the floor.

## Accessibility & Inclusion
- Respect prefers-reduced-motion.
- Full keyboard control and screen-reader announcements of the step.
- Tap targets large enough for a thumb.
- Plain everyday Chinese, readable at arm's length.
