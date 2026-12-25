![unflatpack — Turn paper manuals into animated assembly guides. A six-drawer cabinet with one drawer sliding into place.](docs/media/unflatpack-social-preview.png)

Turn photos of a paper assembly manual into an animated guide in **English and Simplified Chinese**. Replay each step, scrub through the motion and see which parts to use. Download the guide as one HTML file that works offline.

[Make a guide](https://unflatpack.vercel.app/) · [Try the 12-step example](https://unflatpack.vercel.app/example/cabinet.html) · [Compare results and costs](#why-claude-opus-55-is-the-default) · [Run locally](#run-it) · [Deploy on Vercel](#static-hosting-on-vercel)

You can explore the example without a key. To make your own guide on the public site, use an API key from Anthropic, OpenAI or Google. Your provider bills you directly. No unflatpack account or credits are required.

## Demo

<p align="center"><img src="docs/media/demo-walkthrough.gif" width="300" alt="Claude Opus 5.5 guide animating all 12 steps of the six-drawer cabinet assembly in Chinese"></p>

Watch all 12 steps in the [full-resolution MP4](docs/media/demo-walkthrough.mp4) (51 seconds, recorded from the original Claude Opus 5.5 run), or open the [interactive 12-step example](https://unflatpack.vercel.app/example/cabinet.html) to switch between Chinese and English or replay a step.

The guide screenshots below use the current [published cabinet example](public/example/cabinet.html), which started from the Claude Opus 5.5 output and was corrected against the paper manual; the walkthrough GIF and MP4 still show the original Opus run. The [hand-built Chinese demo](https://unflatpack.vercel.app/demo/cabinet.html) is a separate rendering of the same manual.

| Step 1 · Fit the rails | Step 6 · Fit the casters | Step 9 · Fit the drawer front and back | Step 12 · Insert the remaining drawers |
|---|---|---|---|
| <img src="docs/media/demo-step-01.png" width="200" alt="Six rails fitted to one side panel"> | <img src="docs/media/demo-step-06.png" width="200" alt="Cabinet on its side with four casters fitted"> | <img src="docs/media/demo-step-09.png" width="200" alt="Drawer with the front and back panels attached"> | <img src="docs/media/demo-step-12.png" width="200" alt="Finished cabinet with all six drawers in place"> |

| Dark theme | Upload page | Guide in English |
|---|---|---|
| <img src="docs/media/demo-dark-step-12.png" width="200" alt="Step 12 in the dark theme"> | <img src="docs/media/upload-page-en.png" width="200" alt="English upload page with Claude Opus 5.5 selected and an empty API key field"> | <img src="docs/media/example-guide.png" width="200" alt="Step 1 of the corrected cabinet example in English showing six drawer rails fitted to a side panel"> |

## Make a guide

1. Open [unflatpack](https://unflatpack.vercel.app/), choose a provider and paste a key with access to the model below.
2. Select **Add photos** and add up to **12 photos** in page order. Include the parts list and keep the entire page in focus, especially small hardware drawings. Check the thumbnail numbers before continuing.
3. Select **Make guide** and keep the tab open. The two-page cabinet example took about four and a half minutes with Opus.
4. Compare the preview with the printed manual. Select **Download guide** to keep a copy. Open the HTML file in a browser to replay it offline or switch languages.

| Provider | Model used with a personal key | API key instructions |
|---|---|---|
| Anthropic Claude (default) | `claude-opus-5-5` | [Claude Console](https://platform.claude.com/docs/en/get-api-key) |
| OpenAI | `gpt-6-astra` | [OpenAI platform](https://developers.openai.com/api/docs/quickstart) |
| Google Gemini | `gemini-3.6-flash` | [Google AI Studio](https://ai.google.dev/gemini-api/docs/api-key) |

If **Make guide** is disabled, check that a key is present and at least one photo has loaded. Try JPG or PNG if the browser skips a page. If the provider rejects a request, check the selected provider, model access and available API balance before retrying.

### Privacy and storage

- **Personal keys.** Your browser resizes the photos, converts them to JPEG and sends them with your key directly to the selected provider. The site host serves static files. The provider receives the photos, so only upload manuals you have permission to share.
- **Key handling.** The app clears the key field after each attempt, when you switch providers and when you leave the page. It keeps the key out of browser storage and the exported HTML. Use a trusted site and browser because page scripts and extensions can read form fields.
- **Saved guides.** When browser storage is available, the app caches the latest guide on this device. **Start over** clears the selected photos and removes the cached guide. Downloaded files remain on your device. Save a copy before clearing site data.

## Why Claude Opus 5.5 is the default

**Opus identified the push-in plug in step 4. Sonnet called it a screw.** The close-up on [page 1](demo/drawer-cabinet/shots/manual-p1.png) matches part E in the hardware list. Opus animated the plug moving down into the base. Sonnet instructed the reader to drive a screw into the hole.

On December 15–16, 2026, we compared one completed browser run per model. We used [page 1](demo/drawer-cabinet/shots/manual-p1.png) and [page 2](demo/drawer-cabinet/shots/manual-p2.png) of the cabinet manual with the same [assembly prompt](lib/scene-schema.mjs) and high effort. Both models produced 12 bilingual steps, with casters in step 6, the first drawer in step 11 and the remaining five in step 12.

| Model | Time to guide | Input tokens | Output tokens | Estimated API cost (USD) |
|---|---:|---:|---:|---:|
| Claude Opus 5.5 | 4 min 32 s | 10,003 | 31,146 | $0.66 |
| Claude Sonnet 5.5 | 3 min 40 s | 10,003 | 30,518 | $0.33 |

The estimates use [Anthropic’s base rates](https://platform.claude.com/docs/en/about-claude/pricing) on December 16, 2026. Per million tokens, Opus was $4 for input and $20 for output. Sonnet was $2 for input and $10 for output. Actual charges depend on usage and pricing. We did not measure [OpenAI](https://developers.openai.com/api/docs/pricing/) or [Gemini](https://ai.google.dev/gemini-api/docs/pricing) costs on this manual.

**Check the generated steps against the original drawings.** The app validates the scene structure, geometry and movement references. It cannot verify that the model interpreted each drawing correctly. In the raw Opus run, Opus flagged the plug count as unknown but drew two plugs, placed the second side panel in step 4 even though the manual leaves the timing unclear, modeled one base frame instead of two, omitted the caster screws and inverted two fold directions. The [published example](public/example/cabinet.html) corrects those issues against the manual photos. Treat any generated animation as an illustration and follow the manufacturer’s instructions.

## Run it

Use Node.js 26, the version used in [CI](.github/workflows/ci.yml). Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:4318/](http://127.0.0.1:4318/). No environment file is needed for personal keys. Enter the key on the page. A key in `.env.local` does not populate the browser field.

`npm run dev` builds [the browser entry point](lib/personal.mjs) into `public/personal.js` and starts [the Node server](server.mjs). Restart it after editing the bundled modules. If startup reports missing billing settings, see [optional accounts and credits](#optional-accounts-and-credits).

### Static hosting on Vercel

Import the repository into Vercel with the repository root as the project root. [vercel.json](vercel.json) sets the install command to `npm ci`, the build command to `npm run build` and the output directory to `public/`. Leave provider keys out of the deployment settings.

The public app needs no backend, database or sign-in. [public/config.json](public/config.json) selects personal-key mode. For another static host, run `npm ci` and `npm run build`, then serve the contents of `public/` at the site root over HTTP locally or HTTPS in production. The build generates `personal.js`, which Git ignores.

### How a guide is built

| Change | Files | What to run |
|---|---|---|
| Upload, photo preparation and download | [index.html](public/index.html), [app.js](public/app.js), [site.css](public/site.css) | Refresh the page |
| Provider requests, prompt or validation | [providers.mjs](lib/providers.mjs), [scene-schema.mjs](lib/scene-schema.mjs), [scene-check.mjs](lib/scene-check.mjs) | `npm run build` |
| Animation and bilingual viewer | [guide/](guide/) | `npm run guide:build` regenerates [public/guide.html](public/guide.html) |
| Hand-built Chinese demo | [demo/drawer-cabinet/](demo/drawer-cabinet/) | `npm run demo:build` regenerates the light and dark pages in [public/demo/](public/demo/) |

The browser embeds the validated scene in the viewer template. Each downloaded guide includes its own rendering code, styles and data. Rebuilding the template leaves existing downloads and the [published example](public/example/cabinet.html) unchanged. Both viewers use the [isometric drawing kit](vendor/anatomy/) under its [MIT license](vendor/anatomy/LICENSE).

## Checks

After `npm ci`, run the same checks as [GitHub Actions](.github/workflows/ci.yml). They need no live provider credentials. The last command requires Gitleaks.

```sh
npm run lint
npm test
npm run demo:check
npm run smoke
gitleaks git . --redact
```

The demo check tests the hand-built cabinet geometry. The smoke test rebuilds the browser bundle, starts Node with placeholder settings, checks the example and viewer, and verifies that signed-out requests to the credit APIs are rejected.

To inspect the published cabinet guide without making an API call, run `node scripts/try-cabinet.mjs --check public/example/cabinet.html`. This separate [cabinet checklist](scripts/try-cabinet.mjs) currently exits with status 1 on the published example. It expects two side panels side by side in step 1. The published example shows one panel and tells the reader to repeat the work on the other. The other four checks pass.

## Optional accounts and credits

This section is for operators who want to pay for conversions and sell guide credits. Skip it for the public site or a personal-key deployment.

Run [server.mjs](server.mjs) for this mode. Users can choose **Sign in and use credits** or continue using their own keys. With credits, the browser sends photos to `/api/convert` and the server calls Claude or OpenAI using the operator’s key. Gemini is available with personal keys only.

### Server configuration

Set the following seven billing variables together. Setting **any one** enables billing configuration checks at startup. To return to personal keys only, unset all seven. Keep local settings in the Git-ignored `.env.local` with restricted permissions (`chmod 600 .env.local`). Existing environment variables take precedence.

```dotenv
DATABASE_URL=postgresql://...
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=...
STRIPE_SECRET_KEY=...
STRIPE_WEBHOOK_SECRET=...
PACKS=price_abc:5,price_def:15
PUBLIC_URL=http://127.0.0.1:4318
```

Also supply the key for the selected provider. The server defaults to Claude. For OpenAI, set `AI_PROVIDER=openai` and supply `OPENAI_API_KEY` instead.

```dotenv
AI_PROVIDER=claude
ANTHROPIC_API_KEY=...

# Optional model lists and server address
CLAUDE_MODELS=claude-opus-5-5,claude-sonnet-5-5
OPENAI_MODELS=gpt-6-astra
HOST=127.0.0.1
PORT=4318
```

The browser reads `/config.json` (also available at `/api/config`). It exposes the provider, model list, public Supabase URL and client key, and purchasable packs. Keep database credentials, Stripe secrets and server AI keys out of public files.

**Models.** Without overrides, the server offers only `claude-opus-5-5` or `gpt-6-astra` for the selected provider. The first listed model is the default. With multiple models, the page shows a menu and remembers the choice in that browser. The server rejects requests for unlisted models. The Claude integration requests provider-managed fallback, so the responding model can differ. Check the server log for the model that answered.

Choose image-capable models that accept high effort. OpenAI also needs strict structured JSON output and `detail: "original"` for images. Claude receives the schema as text. These server settings leave the [personal-key model choices](lib/providers.mjs) unchanged.

### Supabase

1. Create a project. Set `SUPABASE_URL` and put the [public client key](https://supabase.com/docs/guides/api/api-keys) in `SUPABASE_ANON_KEY`. Never put a secret or service-role key there.
2. Run [db/schema.sql](db/schema.sql) once in the SQL editor. It creates the private `billing` schema, wallets, ledger and credit functions.
3. Use the [session pooler connection string](https://supabase.com/docs/guides/database/connecting-to-postgres) for `DATABASE_URL`. Enable SSL enforcement, download the database CA certificate and configure certificate verification, for example with `?sslmode=verify-full&sslrootcert=/path/to/the-ca.crt`.
4. Set `PUBLIC_URL` to the site origin without a trailing slash. In [Auth URL Configuration](https://supabase.com/docs/guides/auth/redirect-urls), set the Site URL to that origin and allow the root URL with a trailing slash. Use the same hostname in the browser. Locally, `127.0.0.1` and `localhost` keep separate sessions.
5. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for production sign-in emails.

### Stripe

1. In test mode, create a one-time price per pack. Set `STRIPE_SECRET_KEY` to the test secret key. Stripe supplies the price and currency. In `PACKS`, list price IDs and credits in display order. For example, `price_abc:5` grants five credits.
2. Start the [Stripe webhook listener](https://docs.stripe.com/checkout/fulfillment?ui=full-page) and copy its signing secret into `STRIPE_WEBHOOK_SECRET` before starting the server.

```sh
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded --forward-to 127.0.0.1:4318/api/stripe
```

3. Start the app with `npm run dev`, sign in and buy a pack with [Stripe’s test card](https://docs.stripe.com/testing) `4242 4242 4242 4242`. Check that the balance increases when the signed webhook arrives. [The payment handler](lib/pay.mjs) credits a paid Checkout session once, even if Stripe sends the event again.

### Deploying the optional paid service

Run `npm ci && npm run build`, then `node server.mjs`. Set `HOST=0.0.0.0` on the host and update `PUBLIC_URL` and the Supabase redirects to the production origin. The Node server accepts conversion bodies up to 64 MiB. Check the request size and timeout limits of the host and any proxy. Allow at least ten minutes for conversion requests and test with your own manuals.

Register `https://<domain>/api/stripe` for both events listed above and use that endpoint’s signing secret. Test a purchase on the deployed site before going live. For live payments, switch the Stripe key and price IDs, register the live webhook and replace the signing secret. A `[stripe] bad webhook signature` log entry means the app rejected the event.

### Credits and refunds

- [Authentication](lib/auth.mjs) checks the Supabase session. [The wallet](lib/wallet.mjs) grants one free credit per new account. Each guide uses one credit for up to 12 photos.
- [The conversion handler](lib/convert.mjs) spends the credit after validating the request. It attempts a refund on provider failure, invalid output, a non-manual result or a detected disconnect during generation. The rolling 24-hour limit is 20 starts per account, including refunded attempts.
- Server logs include the user ID, elapsed time, model and token counts for completed calls. Use your own usage data to price packs. The app’s credit refunds are separate from provider charges.

**Gift credits.** In the Supabase SQL editor, replace the user ID with the UUID from Authentication and use a unique reference for each gift. The function returns the new balance, or null if the reference was already used.

```sql
select billing.grant_credits('<user id>', 3, 'gift', 'gift:<unique id>');
```

**Recover a failed refund.** If the log shows `refund failed refund:<id>`, restore database access and substitute the same ID in both places below. Reusing the refund reference prevents duplicate credits.

```sql
select billing.grant_credits(user_id, 1, 'refund', 'refund:<id>')
from billing.ledger where ref = 'spend:<id>';
```
