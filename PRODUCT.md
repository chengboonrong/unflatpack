# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two groups. **Makers**: people assembling furniture, who sign in and pay per guide (owner, 2026-11-16; earlier: the owner and invited sellers). They photograph a paper manual and make a guide. **Readers**: the buyers who open the finished guide on a phone while assembling, as in the drawer-cabinet guide (`demo/drawer-cabinet/PRODUCT.md`). Both groups read Simplified Chinese or English.

## Product Purpose
Turn photos of a paper assembly manual into a step-by-step guide in Chinese and English: one step at a time, each with the manual's own drawing cropped from the photo, the parts it uses, plain instructions and a tip. Success means a buyer follows it on a phone without decoding the paper drawings, and a maker gets a usable guide from one upload.

## Operating Context
- Makers: on a phone or a computer, upload up to 12 photos, wait about a minute, preview, download one HTML file.
- Readers: phone in one hand on the floor among the parts; the guide is a single static HTML file that needs no server or network.

## Capabilities and Constraints
- Making a guide needs an account and a credit (owner, 2026-11-16, replacing access codes). Sign-in is by email link (Supabase). 1 credit = 1 guide of up to 12 photos; a new account gets 1 free credit, once. Viewing guides, the demo and the example stay free.
- Credits are bought in packs through Stripe Checkout; prices and currency live in Stripe, `PACKS` maps price ids to credits. Each purchase is credited once. The balance is a ledger in Postgres (`billing` schema, `db/schema.sql`), never exposed to browsers.
- A credit is spent after the request is validated and before the AI call, and refunded if the AI call fails or the photos aren't a manual. Daily cap: 20 guides started per rolling 24 hours (refunded ones count too).
- The AI keys, `DATABASE_URL` and the Stripe keys stay server-side (never in the browser, logs or git). Only `SUPABASE_URL` and `SUPABASE_ANON_KEY` reach the page.
- Two AI providers: Claude by default, OpenAI by setting `AI_PROVIDER=openai` (owner, 2026-11-13). The privacy line names the one in use.
- Model choice: the owner lists allowed models per provider (`CLAUDE_MODELS`, `OPENAI_MODELS`, first is the default; defaults `claude-opus-5-5` and `gpt-6-astra`), and with two or more listed makers pick on the page (owner, 2026-11-13). The paid launch lists one per provider, so the menu stays hidden (2026-11-16). The server refuses unlisted models, because each guide costs the owner an API call. Exception: Claude's server-side fallback may re-run a safety-declined request on an earlier model of the same line; the log names it.
- One AI call per guide (structured JSON: parts, steps, tips, warnings, notes, a box per drawing); the browser crops the drawings from its own copies of the photos.
- Bilingual zh/en throughout: the site and every guide (owner, 2026-11-10).
- Photos are never stored.
- Measured: 2 photos took 49–63 s and about 6.7K input / 5.4–6.3K output tokens.

## Brand Commitments
Working name 照着装 · Follow Along (assumption: the owner asked for name ideas and has not chosen; it lives in one place in `public/app.js`). Visual style: the same IKEA-like booklet as the drawer-cabinet guide, without IKEA's name, logo or blue-and-yellow.

## Product Principles
- Faithful to the paper manual: same steps, order and part codes; nothing invented.
- Honest about gaps: what the drawing does not show is said plainly in the tip or the notes.
- If anything differs, the paper manual wins; every guide says so.

## Accessibility & Inclusion
- Thumb-sized targets (44px+), keyboard control, screen-reader step announcements.
- Plain everyday Chinese and English.
