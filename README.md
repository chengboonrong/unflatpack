# unflatpack · 照着装 · Follow Along

Turns photos of a paper assembly manual into a step-by-step phone guide (Chinese + English). An animated isometric tutorial for a six-drawer cabinet is included as a demo.

## Run it

```sh
npm install
npm run dev        # http://127.0.0.1:4318/
```

`.env.local` (not in git, chmod 600) holds:

```
ANTHROPIC_API_KEY=...
ACCESS_CODES=owner:ABCDE-FGHIJ,friend:KLMNP-QRSTU
```

Add a person by adding a `name:code` pair; remove the pair to revoke them. Restart the server after editing. The server log shows who made each guide and its token use.

## The service

- `lib/convert.mjs`: the access-code check and the one Claude call (structured JSON).
- `server.mjs`: local server for `public/` and `POST /api/convert`, bound to 127.0.0.1.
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
