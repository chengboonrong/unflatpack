# unflatpack · 照着装 · Follow Along

Turns photos of a paper assembly manual into a step-by-step phone guide (Chinese + English). An animated isometric tutorial for a six-drawer cabinet is included as a demo.

## Demo

<p align="center"><img src="docs/media/demo-walkthrough.gif" width="300" alt="The drawer-cabinet demo playing all 12 steps, each an isometric animation of the parts going together"></p>

All 12 steps of the drawer-cabinet demo on a phone (50 s). Full-resolution video: [`docs/media/demo-walkthrough.mp4`](docs/media/demo-walkthrough.mp4).

| Step 1: rails onto the side panels | Step 6: casters | Step 9: drawer front | Step 12: finished |
|---|---|---|---|
| <img src="docs/media/demo-step-01.png" width="200" alt="Step 1"> | <img src="docs/media/demo-step-06.png" width="200" alt="Step 6"> | <img src="docs/media/demo-step-09.png" width="200" alt="Step 9"> | <img src="docs/media/demo-step-12.png" width="200" alt="Step 12"> |

| Dark theme | Upload page | A guide the service made |
|---|---|---|
| <img src="docs/media/demo-dark-step-12.png" width="200" alt="Step 12 in the dark theme"> | <img src="docs/media/upload-page-en.png" width="200" alt="The upload page in English"> | <img src="docs/media/example-guide.png" width="200" alt="Step 1 of the guide made from two photos of the manual"> |

## Run it

```sh
npm install
npm run dev        # http://127.0.0.1:4318/
```

`.env.local` (not in git, chmod 600) holds:

```
ACCESS_CODES=owner:ABCDE-FGHIJ,friend:KLMNP-QRSTU
AI_PROVIDER=claude            # or openai; claude when left out
ANTHROPIC_API_KEY=...         # for claude
OPENAI_API_KEY=...            # for openai
```

Only the key for the chosen provider is needed; the server refuses to start without it. Claude uses `claude-opus-5-5`, OpenAI uses `gpt-6-astra` with photos sent at their original size so the drawing boxes match. The upload page names whichever provider is set in its privacy line.

Add a person by adding a `name:code` pair; remove the pair to revoke them. Restart the server after editing. The server log shows who made each guide and its token use.

## The service

- `lib/convert.mjs`: the access-code check and the one AI call (Claude or OpenAI, structured JSON). `npm test` checks the OpenAI path against a fake server.
- `server.mjs`: local server for `public/`, `POST /api/convert` and `GET /api/ai` (which provider is set), bound to 127.0.0.1.
- `public/index.html`, `app.js`, `site.css`: the upload page; resizes photos, calls the API, crops the drawings, builds the guide.
- `public/guide.html`: the guide viewer and template; the downloaded guide is this file with the data filled in.
- `public/example/cabinet.html`: a guide this service made from two phone photos of the drawer-cabinet manual.

## The demo: drawer-cabinet tutorial

A hand-built interactive version of the same cabinet's manual: 12 steps, each a moving isometric drawing of the parts going together (Simplified Chinese). Served at `/demo/cabinet.html` and linked from the upload page.

```sh
npm run demo:build   # writes public/demo/cabinet.html (light) and cabinet-dark.html
npm run demo:check   # every step builds; no parts intersect
```

- `demo/drawer-cabinet/`: `scene.mjs` (geometry, steps, texts), `live.js` (runtime), `cabinet.css`, `build.mjs`, `check.mjs`, `PRODUCT.md`, `DESIGN.md`, and the manual photos in `shots/`.
- `vendor/anatomy/`: the isometric drawing kit it builds with (MIT, see `vendor/anatomy/LICENSE`).
