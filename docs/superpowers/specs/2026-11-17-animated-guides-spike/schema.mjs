// The scene contract the model fills in: data only. Shared by call.mjs (sent to the API) and scene-generic.mjs (renders it).
const V3 = { type: "array", items: { type: "number" }, description: "[x, y, z] in millimetres" };
const str = (description) => ({ type: "string", description });
const obj = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

const range = {
  shape: str("id of a shape"),
  first: { type: "integer", description: "first instance index (0-based)" },
  last: { type: "integer", description: "last instance index, inclusive" },
  offset: { ...V3, description: "where these instances sit in this step, as a displacement in mm from their assembled position; [0,0,0] = assembled position" },
};

export const SCHEMA = obj({
  product: str("what the product is, as the manual shows it, in Simplified Chinese"),
  parts: { type: "array", items: obj({ code: str("part code as printed: 1, 2, A, B ..."), name: str("short name in Simplified Chinese"), count: str("count printed or clearly countable in the drawings; empty string if unknown") }) },
  shapes: {
    type: "array",
    description: "The assembled product as simple solids in one shared frame. A shape with count > 1 is a row of identical instances.",
    items: obj({
      id: str("unique id, e.g. side_left_sheet"),
      part: str("part code this solid belongs to, or empty string"),
      kind: { type: "string", enum: ["box", "rod", "screw"], description: "box: rectangular solid (panels, bars, sheets, plates). rod: cylinder (wheels, tubes, pins). screw: fastener with a head" },
      min: { ...V3, description: "assembled position: lower corner of the axis-aligned bounding box of instance 0, mm" },
      max: { ...V3, description: "assembled position: upper corner of the axis-aligned bounding box of instance 0, mm" },
      axis: { type: "string", enum: ["+x", "-x", "+y", "-y", "+z", "-z"], description: "rod: its length direction. screw: the direction its head faces (out of the hole). box: use +z" },
      tone: { type: "string", enum: ["hi", "mid", "lo"], description: "hi = light sheet metal/panel, mid = bars/brackets, lo = dark rubber/plastic" },
      count: { type: "integer", description: "number of identical instances (1 for a single part)" },
      step: { ...V3, description: "instance i is instance 0 moved by i × step (mm); [0,0,0] when count is 1" },
    }),
  },
  steps: {
    type: "array",
    items: obj({
      title: str("short step title, Simplified Chinese"),
      text: str("one or two plain sentences: what to do, Simplified Chinese"),
      tip: str("one short tip; say plainly where the manual is unclear, Simplified Chinese"),
      uses: { type: "array", items: obj({ code: str("part code"), qty: { type: "integer", description: "how many in this step; 0 if not known" } }) },
      pose: { type: "string", enum: ["upright", "on_left_side", "on_right_side", "on_back", "on_front", "upside_down"], description: "how the whole shown assembly is turned for this step" },
      view: { type: "string", enum: ["three_quarter", "front", "side"], description: "camera: three_quarter (default, sees front and right side), front (looks into the front), side (mostly the right side)" },
      still: { type: "array", description: "instances already in place at the start of the step and not moving", items: obj(range) },
      moves: {
        type: "array",
        description: "instances that arrive in this step; they are highlighted",
        items: obj({
          ...range,
          label: str("short counter label for the live count, Simplified Chinese, e.g. 滑轨"),
          stagger: { type: "number", description: "seconds between successive instances starting; 0 = all together" },
          keys: {
            type: "array",
            description: "keyframes for instance `first`: t seconds, d = displacement in mm (product frame, before pose) from the instance's final position. First key is the start pose off to the side, last key must be d = [0,0,0]",
            items: obj({ t: { type: "number" }, d: V3 }),
          },
        }),
      },
    }),
  },
});

export const SYSTEM = `You turn photos of a paper flat-pack assembly manual into a 3D scene description. Our renderer draws it as an animated isometric assembly guide: one step at a time, the parts already in place drawn plain, the parts being installed highlighted and sliding in along keyframed paths.

FRAME (one shared frame for the whole product, millimetres):
- x across the product's width, +x = the side on your right when facing its front.
- y depth, +y = the front (drawer fronts, handles), -y = the back.
- z up, z = 0 at the floor under the assembled product (casters/feet reach down to z = 0).
- Every shape is given at its ASSEMBLED position. No dimensions are printed; estimate plausible proportions from the drawings (typical sizes are fine) and keep everything consistent so parts touch where they join and never overlap by more than a sliver.

SHAPES:
- Build each part from a few boxes, rods and screws. Thin sheet panels are thin boxes (1–2 mm thick). A U-shaped tray is a bottom plate plus two wall boxes. Give a part enough pieces to be recognisable (flanged posts, rails, brackets, wheel + fork for a caster) but stay under ~60 shape entries.
- Repeated identical parts use count + step (e.g. 6 rails stacked up one side: count 6, step [0,0,dz]). A whole drawer assembly that repeats 6 times: give each drawer piece count 6 with the same step so instance i of every piece belongs to drawer i.
- Each shape names its part code from the manual's parts list.

STEPS:
- Follow the manual exactly: the same steps, in the same order, with the same part codes. The manual has no words, so describe what each drawing shows.
- Each step lists the instances shown: still (already in place) and moves (arriving now). Show only what that step's drawing shows: e.g. a drawer-building step shows only drawer 0's pieces, no cabinet. The camera fits whatever is shown.
- offset moves instances away from their assembled position for the whole step, for when the manual shows parts apart (e.g. two side panels side by side before they are joined). Use [0,0,0] otherwise.
- pose turns the whole shown assembly when the manual shows it lying down (e.g. on its side to fit casters).
- keys: 2–4 keyframes over roughly 1–2.5 s; the first key's d starts 100–400 mm away along the direction the manual's arrows show (down onto hooks, slid in from the front, pushed in from the side), the last key is d = [0,0,0]. Use stagger (0.2–0.5 s) so a row of identical parts arrives one after another. A step's total length should stay under ~5 s.
- Fold or bend actions cannot be animated; show the folded result arriving instead, and say so in the tip.
- Texts are in Simplified Chinese, plain everyday words for someone kneeling on the floor with the parts. The tip says plainly where the manual is unclear (which screw, how many, which way). Never invent a brand, model name or dimension in the texts.
- uses lists the part codes of the step with the quantity printed or clearly countable in the drawing; 0 if unknown.`;

export const ASK = "These two photos are the whole paper manual of one product (page 1 then page 2). Return the scene.";
