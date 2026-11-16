# unflatpack as a paid service

Agreed 2026-11-16. Customers: people assembling furniture (not furniture sellers).

## Shape

- Making a guide is paid. Viewing guides, the demo and the example stay free.
- One account and one balance across web, iOS and Android. Credits bought anywhere work everywhere.
- 1 credit = 1 guide of up to 12 photos. New accounts get 1 free credit.
- Credits are sold in packs (around US$1 a guide). Prices live in Stripe and the app stores, set after the Phase 0 cost test.
- A credit is taken when a guide starts and given back if it fails, the AI declines, or the photos aren't a manual. A per-account daily cap stops abuse of the give-back.
- Each purchase is credited once, even if the payment notice arrives twice.
- Photos are still not kept.

## Phases

| Phase | Delivers |
|---|---|
| 0 | Cost of a long (8–12 page) manual on Opus 5.5 and Sonnet 5.5; prices; hosting chosen |
| 1 | Email-link accounts (Supabase), credit balance, Stripe Checkout, AI service on an always-on host: paid web launch. Access codes go away. |
| 2 | Guide library across devices, private share links |
| 3 | iOS and Android via Capacitor around `public/`; consumable in-app packs through RevenueCat feeding the same balance; in-app account deletion; offline library |
| Later | Seller plans |

## Constraints that apply throughout

- AI service host must accept request bodies over 4.5 MB and requests of about a minute. Vercel's free plan forbids commercial use.
- Sign-in by email link only (other social sign-ins oblige Sign in with Apple on iOS).
- iOS: credit packs must also be sold in-app; no web prices or purchase links in the iOS app outside the US storefront.
- Terms, privacy and refund pages before launch; manuals are the user's own, for their own use.
- Sales tax on digital services: check with an accountant before launch.
