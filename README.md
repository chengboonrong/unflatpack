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
CLAUDE_MODELS=claude-opus-5-5,claude-sonnet-5-5   # optional: models makers may pick; first is the default
OPENAI_MODELS=gpt-6-astra                         # optional, same for openai
```

Only the key for the chosen provider is needed; the server refuses to start without it. The upload page names whichever provider is set in its privacy line.

**Models.** Left out, the model lists are `claude-opus-5-5` and `gpt-6-astra`. With two or more models listed, the upload page shows a Model menu (the first is marked default; a maker's choice is remembered in their browser), and the server refuses any model not on the list. The server log names the model that answered. With Claude, a request that a safety check declines is re-run on an earlier model of the same line (Opus 5.5 → Opus 5 or 4.8, Sonnet 5.5 → Sonnet 5) even if that model isn't listed; this is rare for assembly manuals and shows in the log. A listed model must read images and support structured JSON output and an effort/reasoning setting; for OpenAI it must also accept images at `detail: "original"`, or the cropped drawings won't line up. Try a new model on a real manual before listing it.

Add a person by adding a `name:code` pair; remove the pair to revoke them. Restart the server after editing. The server log shows who made each guide and its token use.

## Cost

Each guide is one AI call, paid from the API key in `.env.local`. The upload page tells makers that the site owner pays, with the figure below for the model they picked.

| Model | List price (per 1M tokens in / out) | Measured: 2-page cabinet manual | Cost per guide |
|---|---|---|---|
| `claude-opus-5-5` (default) | $4 / $20 | 6.7K in, 5.5K–6.3K out | about **$0.14–0.15** |
| `claude-sonnet-5-5` | $2 / $10 | 6.7K in, 8.3K out | about **$0.10** |
| `gpt-6-astra` | $10 / $50 | not measured yet | estimate: $0.35 or more |

- Measured 2026-11-13 at the prices then listed by Anthropic and OpenAI; check their pricing pages before relying on them.
- Cost grows with pages: each photo adds input tokens and each step adds output (thinking is billed as output). A 12-page manual costs several times a 2-page one.
- The `gpt-6-astra` figure assumes the same token counts as Claude; photos sent at original size may use more input tokens. The first real run will tell.
- The server log prints each guide's token use (`in … out …`), so you can work out real costs from it.
- Requests the server turns away itself (wrong access code, unlisted model, unreadable photos) never reach the AI and cost nothing. For requests a safety check declines, see Anthropic's [how refusals are billed](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback#how-refusals-are-billed).

## Hosting

The Vercel project serves `public/` as static files only (`vercel.json`, `.vercelignore`): the upload page, the example guide and the demo. The AI service isn't hosted there, so on that site the code check and Make step say the service isn't available. Vercel functions take request bodies of about 4.5 MB and have a time limit, while a guide upload can be bigger and take about a minute; host `server.mjs` somewhere that allows both.

## The service

- `lib/convert.mjs`: the access-code check and the one AI call (Claude or OpenAI, structured JSON). `npm test` checks the OpenAI path against a fake server.
- `server.mjs`: local server for `public/`, `POST /api/convert` and `GET /api/ai` (the provider and its allowed models), bound to 127.0.0.1.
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
