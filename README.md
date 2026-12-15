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
| <img src="docs/media/demo-dark-step-12.png" width="200" alt="Step 12 in the dark theme"> | <img src="docs/media/upload-page-en.png" width="200" alt="English upload page with Claude Opus 5.5 selected and an empty API key field"> | <img src="docs/media/example-guide.png" width="200" alt="Step 1 of the Claude Opus 5.5 guide showing six drawer rails fitted to a side panel"> |

## Run it

Open [unflatpack on Vercel](https://unflatpack.vercel.app/) or run it locally with Node.js 26. No environment settings are needed for personal keys.

```sh
npm ci
npm run dev        # http://127.0.0.1:4318/
```

The default is [Claude Opus 5.5](#why-claude-opus-55-is-the-default) (`claude-opus-5-5`). You can also choose OpenAI (`gpt-6-astra`) or [Google Gemini](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) (`gemini-3.6-flash`). Paste an API key with access to that model, add up to 12 photos and select **Make guide**. Your provider charges your account directly. No app account or credits are required.

Your browser sends the key and photos directly to the selected provider. Validation, preview and HTML export run locally. The app clears the key after each attempt or provider change and never saves it in browser storage or the downloaded guide. The last guide is cached on this device until you select **Start over**. Use a trusted browser and site, as page scripts and browser extensions may be able to read the key.

### Static hosting on Vercel

Import this repository into Vercel. The included `vercel.json` runs `npm ci` and `npm run build`, then publishes only `public/`. No functions, server keys, database or sign-in are needed. Leave API keys out of the deployment settings. To test the same build locally, run `npm ci && npm run build` and serve `public/` with any static HTTP server.

### Optional accounts and credits

For server-funded guides, sign in and use credits. 1 credit is 1 guide of up to 12 photos. A new account gets 1 free credit, once. Makers sign in with an email link (Supabase), buy packs through Stripe Checkout, and the server keeps the balance in Postgres. Viewing a guide, the demo and the example stays free.

To enable this option, supply all of the Supabase, Stripe and database settings below. `.env.local` (not in git, chmod 600) holds them; variables already set in the environment win, which is how a host passes them.

```
# Required. The server refuses to start if any is missing.
DATABASE_URL=postgresql://...        # Supabase session pooler string. Server only.
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=...                # the page gets these two (via /api/config); they are meant to be public
STRIPE_SECRET_KEY=sk_test_...        # server only
STRIPE_WEBHOOK_SECRET=whsec_...      # server only
PACKS=price_abc:5,price_def:15       # Stripe price id : credits, first is listed first
PUBLIC_URL=http://127.0.0.1:4318     # where Stripe sends makers back; the real domain on a host, no trailing slash

# The AI key for the provider you use. Server only. The server refuses to start without it.
AI_PROVIDER=claude                   # or openai; claude when left out
ANTHROPIC_API_KEY=...                # for claude
OPENAI_API_KEY=...                   # for openai

# Optional
CLAUDE_MODELS=claude-opus-5-5,claude-sonnet-5-5   # models makers may pick; first is the default
OPENAI_MODELS=gpt-6-astra                         # same for openai
HOST=127.0.0.1                       # use 0.0.0.0 on a host
PORT=4318
```

Only the keys the page may see are `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Everything else stays on the server. Prices and currency live in Stripe only; `PACKS` just says how many credits each price id is worth. The upload page names whichever AI provider is set in its privacy line. Photos are never stored.

**Models.** Left out, the model lists are `claude-opus-5-5` and `gpt-6-astra`. With two or more models listed, the upload page shows a Model menu (the first is marked default; a maker's choice is remembered in their browser), and the server refuses any model not on the list. For a paid launch, list one model per provider so the menu stays hidden. The server log names the model that answered. With Claude, a request that a safety check declines is re-run on an earlier model of the same line (Opus 5.5 → Opus 5 or 4.8, Sonnet 5.5 → Sonnet 5) even if that model isn't listed; this is rare for assembly manuals and shows in the log. A listed model must read images and support an effort/reasoning setting. Claude gets the scene format as text in its instructions and the server checks every answer; an OpenAI model must also support strict structured JSON output and accept images at `detail: "original"`. Try a new model on a real manual before listing it.

**Credits.** A credit is spent once the request is valid (signed in, photos readable, model listed) and before the AI call. It is refunded when the AI call fails, the maker closes the page before the guide is back, or the result isn't a manual. Daily cap: 20 guides started per rolling 24 hours (refunded ones count too; `DAILY_GUIDES` in `server.mjs`). The server log shows the user id, time and token use of each guide.

### Supabase

1. Create a project. Take `SUPABASE_URL` and the anon key from Project Settings, API.
2. Open the SQL editor and run `db/schema.sql` once. It creates the `billing` schema (wallets, ledger, `grant_credits`, `spend_credit`) and revokes access from `public`, so the browser can't touch it. Don't run it twice.
3. Set `DATABASE_URL` to the **session pooler** connection string (Project Settings, Database), not the direct one. Turn on SSL enforcement (Project Settings, Database), download Supabase's CA certificate from the same page, and end the string with `?sslmode=verify-full&sslrootcert=/path/to/the-ca.crt`. pg 8 treats a bare `sslmode=require` like `verify-full`, so the certificate is needed either way.
4. Authentication, URL Configuration: set Site URL to `PUBLIC_URL` (`http://127.0.0.1:4318` locally; `localhost` is a different origin and keeps a separate sign-in) and add the same address to the redirect URLs. The email link sends makers back there.
5. For launch, set custom SMTP. The built-in sender allows only a few emails an hour.

### Stripe (test mode first)

1. Create one Product with a one-time price per pack. Put the price ids in `PACKS`, e.g. `price_abc:5,price_def:15`.
2. Put the test secret key in `STRIPE_SECRET_KEY`.
3. For local work, forward webhooks to the server and use the signing secret it prints as `STRIPE_WEBHOOK_SECRET`:

```sh
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded --forward-to 127.0.0.1:4318/api/stripe
```

4. Pay with Stripe's test card `4242 4242 4242 4242`. The balance on the page goes up when the webhook arrives.

Each purchase is credited once, even if Stripe sends the notice twice.

### Gifting credits

Run this in the Supabase SQL editor. The last argument must be unique; reusing it does nothing and returns null.

```sql
select billing.grant_credits('<user id>', 3, 'gift', 'gift:<anything unique>');
```

The user id is in Authentication, Users. It returns the new balance.

### A refund that failed

A log line `refund failed refund:<id>: …` means a guide failed and the database refused the refund. Once the database is back, give the credit back with the same ref (running it twice does nothing):

```sql
select billing.grant_credits(user_id, 1, 'refund', 'refund:<id>') from billing.ledger where ref = 'spend:<id>';
```

## Checks

CI (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `main`. Three jobs run side by side. One scans the whole git history for secrets with gitleaks. One runs ESLint (`npm run lint`). One runs the unit tests (`npm test`), the demo check (`npm run demo:check`) and a smoke test (`npm run smoke`). The smoke test starts `server.mjs` with placeholder settings, loads the pages, and checks that the API refuses signed-out calls. It needs no keys and reaches no outside service. Run the same commands locally before pushing. For secrets, run `gitleaks git . --redact`.

## Why Claude Opus 5.5 is the default

**Opus identified the push-in plug in step 4. Sonnet called it a screw.** The close-up on [page 1](demo/drawer-cabinet/shots/manual-p1.png) matches part E in the hardware list. Opus named E and animated the plug moving down into the base. Sonnet instructed the reader to drive a screw into the hole.

We tested the same two photos ([page 1](demo/drawer-cabinet/shots/manual-p1.png) and [page 2](demo/drawer-cabinet/shots/manual-p2.png)) with the same [assembly prompt](lib/scene-schema.mjs) and high effort on December 15–16, 2026. Both browser runs produced 12 steps in English and Simplified Chinese, with casters in step 6, the first drawer in step 11 and the remaining five in step 12.

| Model | Time to guide | Input tokens | Output tokens |
|---|---:|---:|---:|
| Claude Opus 5.5 | 4 min 32 s | 10,003 | 31,146 |
| Claude Sonnet 5.5 | 3 min 40 s | 10,003 | 30,518 |

These results cover one completed run per model on one manual. **Check the animation against the printed drawings.** Opus correctly flagged the plug count as unknown but drew two plugs. It also placed the second side panel in step 4 even though the manual leaves the timing unclear.

## Cost for server-funded guides

Each guide is one AI call, paid from the API key. The estimates below use earlier measurements. The December runs above generated substantially more output tokens, so check your own usage before setting pack prices.

| Model | List price (per 1M tokens in / out) | Measured: 2-page cabinet manual | Cost per guide |
|---|---|---|---|
| `claude-opus-5-5` (default) | $4 / $20 | 6.7K in, 5.5K–6.3K out | about **$0.14–0.15** |
| `claude-sonnet-5-5` | $2 / $10 | 6.7K in, 8.3K out | about **$0.10** |
| `gpt-6-astra` | $10 / $50 | not measured yet | estimate: $0.35 or more |

- Measured 2026-11-13 at the prices then listed by Anthropic and OpenAI; check their pricing pages before relying on them.
- Cost grows with pages: each photo adds input tokens and each step adds output (thinking is billed as output). A 12-page manual costs several times a 2-page one.
- The `gpt-6-astra` figure assumes the same token counts as Claude; photos sent at original size may use more input tokens. The first real run will tell.
- The server log prints each guide's token use (`in … out …`), so you can work out real costs from it.
- Requests the server turns away itself (not signed in, no credits, unlisted model, unreadable photos) never reach the AI and cost nothing. For requests a safety check declines, see Anthropic's [how refusals are billed](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback#how-refusals-are-billed).

## Deploying the optional paid service

Run `npm ci && npm run build`, then `node server.mjs` on a host that allows request bodies over 4.5 MB and a response time of at least 10 minutes: a 2-page manual takes about 4–5 minutes, and longer manuals take more. Cloudflare's proxy and quick tunnels cut a response off at about 100 s, so use localhost or a host without that limit. Set `HOST=0.0.0.0` and, for paid accounts, the required settings above in the host's dashboard (live Stripe keys only at launch). Set `PUBLIC_URL` to the real domain, and Supabase's Site URL and redirect URLs to the same domain.

In Stripe, add a webhook endpoint `https://<domain>/api/stripe` for the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Its signing secret goes in `STRIPE_WEBHOOK_SECRET`. Then repeat the test-mode purchase on the deployed site before switching to live keys. Live mode needs its own webhook endpoint: add the same endpoint and events in live mode and replace `STRIPE_WEBHOOK_SECRET` with that endpoint's signing secret. A wrong secret shows in the log as `[stripe] bad webhook signature`, and purchases aren't credited until it is fixed.

## The service

- `lib/providers.mjs`: shared provider requests and scene validation. The browser bundle exposes only the personal-key entry point.
- `lib/convert.mjs`: server-funded models and credit handling.
- `lib/auth.mjs`: checks the sign-in token with Supabase.
- `lib/wallet.mjs`: the credit balance, spend and grant over `db/schema.sql`.
- `lib/pay.mjs`: Stripe Checkout and the webhook that credits a purchase.
- `db/schema.sql`: the `billing` schema in Postgres.
- `server.mjs`: serves `public/` and the API (`/api/config`, `/api/me`, `/api/convert`, `/api/checkout`, `/api/stripe`), bound to `HOST` (127.0.0.1 unless set).
- `public/index.html`, `app.js`, `site.css`: the upload page; signs in, resizes photos, calls the API, and fills the scene the AI returns into the guide template.
- `public/guide.html`: the animated guide viewer and template, generated from `guide/` by `npm run guide:build`; the downloaded guide is this file with the scene filled in.
- `public/example/cabinet.html`: a guide this service made from two phone photos of the drawer-cabinet manual.

## The demo: drawer-cabinet tutorial

A hand-built interactive version of the same cabinet's manual: 12 steps, each a moving isometric drawing of the parts going together (Simplified Chinese). Served at `/demo/cabinet.html` and linked from the upload page.

```sh
npm run demo:build   # writes public/demo/cabinet.html (light) and cabinet-dark.html
npm run demo:check   # every step builds; no parts intersect
```

- `demo/drawer-cabinet/`: `scene.mjs` (geometry, steps, texts), `live.js` (runtime), `cabinet.css`, `build.mjs`, `check.mjs`, `PRODUCT.md`, `DESIGN.md`, and the manual photos in `shots/`.
- `vendor/anatomy/`: the isometric drawing kit it builds with (MIT, see `vendor/anatomy/LICENSE`).
