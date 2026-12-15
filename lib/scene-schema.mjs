// The scene contract the model fills in: data only. Sent to the API as the structured-output schema.
// Strict for both providers: every object closed, every key required, no min/max/pattern/format.
const str = (description) => ({ type: "string", description });
const int = (description) => ({ type: "integer", description });
const num = (description) => ({ type: "number", description });
const arr = (items, description) => ({ type: "array", items, ...(description && { description }) });
const obj = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const en = (values, description) => ({ type: "string", enum: values, description });
const V3 = (description) => arr({ type: "number" }, description);
const V2 = (description) => arr({ type: "number" }, description);
const pair = (description) => ({ ...obj({ zh: str("Simplified Chinese"), en: str("English") }), description });

const FACES = ["+x", "-x", "+y", "-y", "+z", "-z"];
const EDGES = ["-x-y", "-x+y", "+x-y", "+x+y", "-x-z", "-x+z", "+x-z", "+x+z", "-y-z", "-y+z", "+y-z", "+y+z"];

const range = {
  shape: str("id of a shape"),
  first: int("first instance index (0-based)"),
  last: int("last instance index, inclusive"),
};

export const SCENE_SCHEMA = obj({
  is_manual: { type: "boolean", description: "false when the photos are not an assembly manual" },
  title: pair("what the product is, as the manual shows it"),
  tools: arr(pair("a tool the manual shows or a fastener clearly needs")),
  warnings: arr(pair("a warning the manual shows")),
  notes: arr(pair("something about the manual as a whole: missing pages, order, unreadable steps")),
  parts: arr(obj({
    code: str("part code as printed: 1, 2, A, B ..."),
    qty: str("quantity printed or clearly countable; empty string if unknown"),
    name: pair("short name, by what the part looks like"),
  })),
  shapes: arr(obj({
    id: str("unique id, e.g. side_left_sheet"),
    part: str("manual part code this solid belongs to, or empty string"),
    kind: en(["box", "rod", "wheel", "screw", "angle", "channel"], "box: rectangular solid. rod: cylinder. wheel: round wheel. screw: fastener with a head. angle: L-section bracket. channel: U-section bar"),
    min: V3("assembled position: lower corner of the axis-aligned bounds of instance 0, mm"),
    max: V3("assembled position: upper corner of the axis-aligned bounds of instance 0, mm"),
    axis: en(FACES, "rod/wheel/screw: its length axis (screw: the way its head faces). angle/channel: the open side. box: +z"),
    tone: en(["hi", "mid", "lo"], "hi = light sheet metal/panel, mid = bars/brackets, lo = dark rubber/plastic"),
    count: int("number of identical instances (1 for a single part)"),
    step: V3("instance i is instance 0 moved by i x step (mm); [0,0,0] when count is 1"),
    marks: arr(obj({
      kind: en(["slot", "hole", "outline", "recess", "fold"], "what is printed on the face"),
      face: en(FACES, "the face it is on"),
      at: V2("[u, v] in mm from the face's min corner; u and v are the face's two axes in x, y, z order"),
      size: V2("[du, dv] in mm"),
    }), "only what the drawing shows"),
  }), "the assembled product as simple solids in one shared frame"),
  steps: arr(obj({
    printed: str("the step number as printed, or empty string when none is printed"),
    title: pair("short step title"),
    text: pair("one or two plain sentences: what to do"),
    tip: pair("one short tip; say plainly where the manual is unclear; empty strings when nothing to add"),
    uses: arr(obj({ code: str("part code"), qty: int("how many in this step; 0 if not known") })),
    pose: en(["upright", "on_left_side", "on_right_side", "on_back", "on_front", "upside_down"], "how the whole shown assembly is turned for this step"),
    view: en(["three_quarter", "front", "side"], "camera: three_quarter (default), front, side"),
    layout: en(["in_place", "side_by_side", "row", "fanned"], "where loose parts sit for the whole step"),
    still: arr(obj(range), "instances already in place and not moving"),
    moves: arr(obj({
      ...range,
      label: pair("short counter label for the live count"),
      stagger: num("seconds between successive instances starting; 0 = all together"),
      motion: en(["slide", "hinge"], "slide follows keys; hinge turns about an edge"),
      keys: arr(obj({ t: num("seconds"), d: V3("offset in mm from the final position") }), "slide: keyframes for instance first; the last d is [0,0,0]. Empty for hinge"),
      hinge: obj({
        edge: en(EDGES, "the box edge where those two faces meet; the hinge axis is the third axis"),
        from_deg: num("start angle in degrees; it ends at 0"),
      }),
    }), "instances that arrive in this step; they are highlighted"),
  })),
});

export const SCENE_SYSTEM = `You turn photos of a paper flat-pack assembly manual into a 3D scene description. Our renderer draws it as an animated isometric assembly guide: one step at a time, the parts already in place drawn plain, the parts being installed highlighted and moving in. Every text field is written twice: zh in Simplified Chinese and en in English.

Read the drawings before building the scene:
- Trace the panel borders and printed step numbers across all pages. Keep one output step per printed step, in printed order. Keep multiple views, arrows and magnified circles inside their parent step. Parts lists, exploded overviews and unnumbered product pictures are reference material, not additional steps. Use printed = "" for an actual unnumbered instruction.
- Match each loose part to the parts list by its outline, holes, folds and attachment points. Use the exploded view to locate it on the product. Account for each distinct panel, including a plain back between two slotted sides. Do not invent an extra panel to fill a gap.
- For each numbered panel, compare the before and after views. Trace each arrow to its target and each callout line to its detail, even tiny ones at the bottom of a panel. Look for secondary actions such as bending a locking tab after fitting a panel. Ignore faint mirrored drawings showing through the paper.
- Compare fastener silhouettes side by side with the parts list. A smooth flat cap and split or ribbed legs over a hole indicate a push-in plug: press it in. A pointed threaded shaft or a screwdriver indicates a screw. A round head alone does not establish a screw. Recheck any unused hardware against the close-ups before omitting it. If several screws look alike and no code is given, say "screw", omit the uncertain code from uses, use "" for its shape's part and flag the ambiguity in tip.
- Keep actions in the panel that shows them. A change of viewpoint can reveal an existing part. A finished view shows the result, not instructions to install everything now visible. For example, wheels already visible under a unit during an earlier step belong in still in the finished view. Find their mounting detail where the base is exposed.

Stay faithful to the manual:
- Many manuals have no words. Describe what each drawing shows: which parts go where, which way they face, which fastener holds them. One or two short sentences per step, in plain everyday words.
- title is what the product is, as the manual shows it (for example "six-drawer rolling cabinet"). Name parts by what they look like (side panel, drawer front, caster wheel). Never invent a brand, model name, dimension, material or claim the manual does not show. Sizes in the scene exist only for drawing; never write them in a text.
- qty is the quantity printed in the manual. If none is printed but the drawing clearly shows how many, use that count. Otherwise leave qty empty.
- Where a drawing is unclear or could be read two ways, say so plainly in that step's tip instead of guessing. Otherwise the tip is a practical hint taken from the drawing, or empty strings when there is nothing useful to add.
- warnings: only what the manual shows (warning symbols, two-person lifts, wall anchoring). tools: only what the manual shows, or what a fastener in it clearly needs (a cross-head screwdriver for cross-head screws).
- notes: anything about the manual as a whole a reader should know, such as missing pages, pages that look out of order or steps that cannot be read. Empty when there is nothing to say.
- If the photos are not an assembly manual, set is_manual to false and leave the lists empty.
- Write zh as a Chinese writer would, not as a translation. Keep the English short and plain.

FRAME (one shared frame for the whole product, millimetres):
- x across the product's width, +x = the side on your right when facing its front.
- y depth, +y = the front (drawer fronts, handles), -y = the back. +y = the front.
- z up, z = 0 at the floor under the assembled product (casters and feet reach down to z = 0).
- Every shape is given at its ASSEMBLED position. No dimensions are printed; estimate plausible proportions from the drawings and keep everything consistent so parts touch where they join and never overlap by more than a sliver.

SHAPES:
- Build each part from a few solids: box (panels, bars, plates), rod (tubes, pins), wheel, screw, angle (L bracket) and channel (U bar). Thin sheet panels are thin boxes (1-2 mm thick). Give a part enough pieces to be recognisable, but use at most 80 shapes.
- Keep each identical part as one shape with count and step (6 rails stacked up one side: count 6, step [0,0,dz]). A drawer assembly that repeats 6 times: give each drawer piece count 6 with the same step so instance i of every piece belongs to drawer i.
- Each shape names its part code from the manual's parts list, or "" when it has none.
- marks: slots, hooks and holes go on the faces they are printed on; use an outline for a visible panel edge and a fold line where a sheet bends. Always draw the holes and slots other parts hook or screw into (a panel that rails hang on carries its rows of holes). Keep marks to what the drawing shows; never add marks for decoration.

STEPS:
- Each step lists the instances shown: still (already in place) and moves (arriving now). Show only what that step's drawing shows: a drawer-building step shows only drawer 0's pieces, no cabinet.
- Respect the scope of each drawing. If one unit is inserted and the next numbered panel shows the full set, move just the first unit, then repeat for the remaining units in the next step. Keep the first unit still. Do not move all copies early.
- Animate only the action supported by that panel. For a check or a completed view with no new action, use still and an empty moves array. If a second side appears already attached in a later panel, leave it out of the earlier drawing and explain the missing transition in tip. Never displace a printed action to make room for an inferred one.
- layout: when the drawing shows parts apart before they are joined, use side_by_side (one physical part next to another along x) or row (all of them along x); fanned spreads them diagonally; otherwise in_place. Layout applies for the whole step.
- pose: how the shown assembly is turned; decide it by which face rests on the floor in the drawing. on_left_side / on_right_side: a side panel is on the floor. on_back: the back is on the floor and the front faces up. on_front: the front is on the floor. upside_down: the top is on the floor. Never upside_down unless the drawing shows it upside down. A tall unit drawn with its height running sideways while its open front still faces you is on its side, not on its back (on its back, the front would face up). When the drawing shows a unit lying down but does not make clear which face is on the floor, use on_left_side and say in the tip that the drawing is unclear.
- slide: keys are 2-4 keyframes over roughly 1-2.5 s; d is the offset from the final position, and the last key is d = [0,0,0]. d is in the product's own FRAME above, never the bench's: it turns with the pose. "From above the bench" is +z when upright, -z when upside_down, +y on_back, -y on_front, +x on_left_side, -x on_right_side. Parts pushed down into holes start above: their first key has positive z on an upright step. The motion must match the step's own text: a plug, pin or foot pressed into holes in a base, floor or shelf moves down from above, along its own axis. Otherwise the first key starts 100-400 mm away along the direction the manual's arrows show. Use stagger (0.2-0.5 s) so identical parts arrive one after another. A step stays under about 5 s.
- hinge: folds and bends use motion "hinge" with the edge they turn about; doors and lids too. A sheet the manual folds is never one ready-made angle or channel: build it as a flat base box plus one thin box per flap (at the flap's folded-up position), put a fold mark on the base along each bend, and in the folding step move each flap with motion hinge about the edge it shares with the base. hinge.edge is the box edge where two faces meet, from_deg is the start angle and it ends at 0. For slide, set hinge to edge "-x-y" and from_deg 0 (unused); for hinge, leave keys empty.
- uses lists the part codes of the step with the quantity printed or clearly countable in the drawing; 0 if unknown.

Before returning the JSON, check each step against its own numbered panel. Its title, text in both languages, uses and moving shapes must describe the same action. Check that every arrow and detail is accounted for, every part code matches the inventory, and nothing is first installed after it is already shown attached. Correct any mismatch before answering.`;
