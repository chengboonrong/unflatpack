# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two groups. **Makers**: the owner and people the owner gives an access code to, typically sellers of flat-pack furniture who want a phone-friendly guide for their buyers. They photograph a paper manual and make a guide. **Readers**: the buyers who open the finished guide on a phone while assembling, as in the drawer-cabinet guide (`demo/drawer-cabinet/PRODUCT.md`). Both groups read Simplified Chinese or English.

## Product Purpose
Turn photos of a paper assembly manual into a step-by-step guide in Chinese and English: one step at a time, each with the manual's own drawing cropped from the photo, the parts it uses, plain instructions and a tip. Success means a buyer follows it on a phone without decoding the paper drawings, and a maker gets a usable guide from one upload.

## Operating Context
- Makers: on a phone or a computer, upload up to 12 photos, wait about a minute, preview, download one HTML file.
- Readers: phone in one hand on the floor among the parts; the guide is a single static HTML file that needs no server or network.

## Capabilities and Constraints
- Access is by code only (owner, 2026-11-10: "not anyone"). Codes live server-side in `ACCESS_CODES` as `name:code` pairs.
- The AI keys (Anthropic, and OpenAI when used) stay server-side in `.env.local` (never in the browser, logs or git).
- Two AI providers: Claude by default, OpenAI by setting `AI_PROVIDER=openai` (owner, 2026-11-13). The privacy line names the one in use.
- Model choice: the owner lists allowed models per provider in `.env.local` (`CLAUDE_MODELS`, `OPENAI_MODELS`, first is the default; defaults `claude-opus-5-5` and `gpt-6-astra`), and makers pick from that list on the page (owner, 2026-11-13). The server refuses unlisted models, because makers spend the owner's API credit. Exception: Claude's server-side fallback may re-run a safety-declined request on an earlier model of the same line; the log names it.
- One AI call per guide (structured JSON: parts, steps, tips, warnings, notes, a box per drawing); the browser crops the drawings from its own copies of the photos.
- Bilingual zh/en throughout: the site and every guide (owner, 2026-11-10).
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
