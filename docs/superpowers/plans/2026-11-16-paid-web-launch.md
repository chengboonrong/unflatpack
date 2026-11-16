# Paid Web Launch (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Makers sign in by email link, get one free guide, buy more guides through Stripe, and each guide takes one credit (given back on failure); the server runs on any always-on host.

**Architecture:** `server.mjs` stays the single Node server for pages and API. Supabase provides email-link sign-in (the page uses supabase-js; the server checks the token against Supabase's `/auth/v1/user`) and the Postgres database, where a `billing` schema holds the balance and an append-only ledger whose unique `ref` makes every grant, spend and refund happen once. Stripe Checkout sells packs; its webhook adds credits.

**Tech Stack:** Node 26 ESM, no build step; `pg` 8.23.1, `stripe` 23.1.0; dev `@electric-sql/pglite` 0.5.14 (Postgres in-process for tests); page loads `@supabase/supabase-js` 2.118.0 from jsdelivr; `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-16-paid-service.md`

## Global Constraints

- 1 credit = 1 guide of up to 12 photos. New account: 1 free credit, granted once (ref `signup:<user id>`).
- Daily cap: 20 spends per account per rolling 24 h (`DAILY_GUIDES = 20` in `server.mjs`).
- A credit is spent after the request is validated (signed in, photos valid, model listed) and before the AI call; it is refunded (ref `refund:<id>` for spend ref `spend:<id>`) when the AI call fails or the result is not a manual (`!guide.is_manual || !guide.steps?.length`).
- Ledger tables and functions live in schema `billing`, never `public` (Supabase exposes `public` to browsers). `EXECUTE` on them is revoked from `public`.
- Server-only secrets: `ANTHROPIC_API_KEY`/`OPENAI_API_KEY`, `DATABASE_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Safe to send to the page: `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- Prices and currency live in Stripe only. `PACKS="price_abc:5,price_def:15"` maps Stripe price ids to credits; first is listed first.
- `PUBLIC_URL` (e.g. `https://unflatpack.example`) is where Stripe returns makers.
- Access codes (`ACCESS_CODES`, `who()`) are removed.
- Every new page string exists in both `zh` and `en`, copied from Task 7.
- Photos are never stored; the privacy line is unchanged.
- Paid launch lists one model per provider (`CLAUDE_MODELS=claude-opus-5-5` unless Phase 0 says Sonnet), so the model menu stays hidden; the menu code stays.
- Pin exact dependency versions in `package.json` (no `^`).

## Review Focus

1. **Stripe sends the same paid event twice, or `completed` then `async_payment_succeeded`:** credits added once. Test in Task 5.
2. **Two tabs spend the last credit at once:** one guide goes ahead, the other gets `credits`. Test in Task 2.
3. **The token expired while the maker sat on the page:** server answers 401 `auth`, the page signs out and shows sign-in rather than a generic error. Server test in Task 3; page handling in Task 7.
4. **Maker returns from Stripe before the webhook lands:** the page keeps checking the balance briefly instead of showing the old number as final. Task 7 step and browser check.
5. **The AI says the photos aren't a manual:** the credit comes back. Test in Task 4.

## Before you start (owner, needed from Task 6)

- Supabase project (region nearest your makers). In SQL editor run `db/schema.sql` once Task 2 exists. Auth → URL configuration: Site URL = `PUBLIC_URL` and add `http://127.0.0.1:4318/`. Copy URL, anon key, and the **session pooler** connection string (`DATABASE_URL`).
- Stripe in **test mode**: one product "Guides", one price per pack. Put ids in `PACKS`.
- Add to `.env.local`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DATABASE_URL`, `STRIPE_SECRET_KEY` (sk_test_…), `STRIPE_WEBHOOK_SECRET` (from `stripe listen`, Task 6), `PACKS`, `PUBLIC_URL=http://127.0.0.1:4318`.

---

### Task 1: Server runs on a host

**Files:**
- Modify: `server.mjs:7-9` (env file), `server.mjs:37` (listen)

**Interfaces:**
- Produces: `HOST` env (default `127.0.0.1`); `.env.local` optional.

- [ ] **Step 1: Make the env file optional**

`try { process.loadEnvFile(...) } catch (e) { if (e.code !== "ENOENT") throw e; }`. Real env vars win either way (Node does not override set vars).

- [ ] **Step 2: Listen on `process.env.HOST || "127.0.0.1"`**; the log line prints that host. Update the top comment.

- [ ] **Step 3: Verify without an env file**

Run from a temp copy with no `.env.local`:
`HOST=0.0.0.0 PORT=4400 ANTHROPIC_API_KEY=x ACCESS_CODES=a:b node server.mjs & sleep 1; curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4400/; kill %1`
Expected: log `http://0.0.0.0:4400/ …`, then `200`. Without `ANTHROPIC_API_KEY`: exits with "needs ANTHROPIC_API_KEY".

- [ ] **Step 4: Commit** `git commit -am "Run the server without .env.local and on any host"`

---

### Task 2: Credit ledger

**Files:**
- Create: `db/schema.sql`, `lib/wallet.mjs`, `lib/wallet.test.mjs`
- Modify: `package.json` (deps `pg` 8.23.1; devDeps `@electric-sql/pglite` 0.5.14)

**Interfaces:**
- Produces: `wallet(db, daily = 20)` where `db.query(text, params) → Promise<{ rows }>` (a `pg.Pool` or a `PGlite`). Returns:
  - `open(userId) → Promise<number>`: grants the signup credit once, returns balance.
  - `balance(userId) → Promise<number>`: 0 when no wallet row.
  - `grant(userId, delta, reason, ref) → Promise<number|null>`: new balance, or `null` if `ref` was used before.
  - `spend(userId, ref) → Promise<number>`: new balance; rejects with an `Error` whose `message` is `"no_credits"` or `"daily_limit"`.

- [ ] **Step 1: Write `db/schema.sql`** (exact; this is the money logic)

```sql
create schema billing;
create table billing.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0)
);
create table billing.ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  reason text not null check (reason in ('signup', 'stripe', 'spend', 'refund', 'gift')),
  ref text not null unique,
  created_at timestamptz not null default now()
);
create index on billing.ledger (user_id, created_at);

-- Adds delta (may be negative) once per ref. Returns the new balance, or null when ref was already used.
create function billing.grant_credits(p_user uuid, p_delta int, p_reason text, p_ref text) returns int
language plpgsql as $$
declare b int;
begin
  insert into billing.ledger (user_id, delta, reason, ref) values (p_user, p_delta, p_reason, p_ref)
    on conflict (ref) do nothing;
  if not found then return null; end if;
  insert into billing.wallets (user_id, balance) values (p_user, p_delta)
    on conflict (user_id) do update set balance = billing.wallets.balance + excluded.balance
    returning balance into b;
  return b;
end $$;

-- Takes one credit for a guide. Raises no_credits or daily_limit.
create function billing.spend_credit(p_user uuid, p_ref text, p_daily int) returns int
language plpgsql as $$
declare b int;
begin
  perform 1 from billing.wallets where user_id = p_user for update;
  if (select count(*) from billing.ledger where user_id = p_user and reason = 'spend'
      and created_at > now() - interval '1 day') >= p_daily then
    raise exception 'daily_limit';
  end if;
  update billing.wallets set balance = balance - 1 where user_id = p_user and balance > 0 returning balance into b;
  if b is null then raise exception 'no_credits'; end if;
  insert into billing.ledger (user_id, delta, reason, ref) values (p_user, -1, 'spend', p_ref);
  return b;
end $$;

revoke all on schema billing from public;
revoke execute on all functions in schema billing from public;
```

- [ ] **Step 2: Write the failing tests** in `lib/wallet.test.mjs`

Setup: `new PGlite()`, `create schema auth; create table auth.users (id uuid primary key);`, insert users A and B, exec `db/schema.sql`, `const w = wallet(db, 3)`.

```js
test("a new account gets one free credit, once", async () => {
  assert.equal(await w.open(A), 1);
  assert.equal(await w.open(A), 1);
});
test("spending takes one credit and stops at zero", async () => {
  assert.equal(await w.spend(A, "spend:1"), 0);
  await assert.rejects(w.spend(A, "spend:2"), /no_credits/);
  assert.equal(await w.balance(A), 0);
});
test("a ref is credited once", async () => {
  assert.equal(await w.grant(A, 5, "stripe", "stripe:cs_1"), 5);
  assert.equal(await w.grant(A, 5, "stripe", "stripe:cs_1"), null);
  assert.equal(await w.balance(A), 5);
});
test("the daily cap stops the fourth spend", async () => {
  await w.spend(A, "spend:3"); await w.spend(A, "spend:4");   // spend:1 was the first
  await assert.rejects(w.spend(A, "spend:5"), /daily_limit/);
});
test("two spends racing for the last credit: one wins", async () => {
  await w.grant(B, 1, "gift", "gift:b");
  const r = await Promise.allSettled([w.spend(B, "spend:b1"), w.spend(B, "spend:b2")]);
  assert.deepEqual(r.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
  assert.equal(await w.balance(B), 0);
});
test("a grant can't take the balance below zero", async () => {
  await assert.rejects(w.grant(B, -5, "gift", "gift:neg"));
  assert.equal(await w.balance(B), 0);
});
test("an unknown account has balance 0", async () => {
  assert.equal(await w.balance("00000000-0000-0000-0000-0000000000ff"), 0);
});
```

- [ ] **Step 3: Run** `node --test lib/wallet.test.mjs`. Expected: FAIL, `wallet.mjs` not found.

- [ ] **Step 4: Implement `lib/wallet.mjs`** with one `select billing.<fn>($1, …) as b` per method; `spend` passes `daily`; `open` = `grant(id, 1, "signup", "signup:" + id)` then `balance(id)`. Rethrow the Postgres error message as-is so `no_credits`/`daily_limit` reach the caller.

- [ ] **Step 5: Run** `node --test lib/wallet.test.mjs`. Expected: 7 pass.

- [ ] **Step 6: Commit** `git add db lib/wallet* package*.json && git commit -m "Add the credit ledger"`

---

### Task 3: Who is signed in

**Files:**
- Create: `lib/auth.mjs`, `lib/auth.test.mjs`

**Interfaces:**
- Produces: `userFrom(header: string|undefined) → Promise<{ id, email } | null>`. Reads `SUPABASE_URL`, `SUPABASE_ANON_KEY` at call time. `null` for a missing, non-Bearer or rejected token (no request made when missing); rejects when Supabase can't be reached or answers 5xx.

- [ ] **Step 1: Write the failing tests** with a fake server answering `GET /auth/v1/user`: 200 `{ id: "u1", email: "a@b.c", aud: "authenticated" }` only when `authorization === "Bearer good"` and `apikey === "anon"`, else 401.

```js
test("a valid token gives the user", async () => assert.deepEqual(await userFrom("Bearer good"), { id: "u1", email: "a@b.c" }));
test("a bad token gives null", async () => assert.equal(await userFrom("Bearer expired"), null));
test("no header gives null without asking Supabase", async () => { hits = 0; assert.equal(await userFrom(undefined), null); assert.equal(hits, 0); });
test("Supabase unreachable rejects", async () => { process.env.SUPABASE_URL = "http://127.0.0.1:9"; await assert.rejects(userFrom("Bearer good")); });
```

- [ ] **Step 2: Run** `node --test lib/auth.test.mjs` → FAIL (module missing).
- [ ] **Step 3: Implement** with `fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { authorization, apikey } })`; 401/403 → `null`; other non-OK → throw; return only `{ id, email }`.
- [ ] **Step 4: Run** → 4 pass.
- [ ] **Step 5: Commit** `git commit -m "Check sign-in tokens against Supabase"`

---

### Task 4: A guide costs a credit

**Files:**
- Modify: `lib/convert.mjs:3` (drop `timingSafeEqual`/`createHash` imports if unused), `:109-122` (delete `digest`, `who`), `:215-232` (`handle`)
- Modify: `lib/convert.test.mjs` (replace the access-code tests at :54-74; keep the others)

**Interfaces:**
- Consumes: Task 2 wallet's `spend`/`grant` shape (tests use a fake).
- Produces: `handle(body, user, wallet) → Promise<[status, json]>`.
  - `!user` → `[401, { error: "auth" }]`
  - bad photos → `[400, { error: "photos" }]`; model not in `MODELS` → `[400, { error: "model" }]` (both before spending)
  - `no_credits` → `[402, { error: "credits" }]`; `daily_limit` → `[429, { error: "limit" }]`; other wallet error → `[500, { error: "server" }]`
  - success → `[200, { guide, credits }]`; not a manual → refund, `[200, { guide, credits }]` with the refunded balance
  - AI failure → refund, then the existing `[status, { error }]`
  - Log lines name `user.id` instead of the access-code name. If the refund itself fails, log `refund failed <ref>` so the owner can grant it by hand.

- [ ] **Step 1: Write the failing tests** (replace :54-74). Fake wallet:

```js
let credits, refs;
const fakeWallet = {
  spend: async (u, ref) => { if (credits < 1) throw new Error("no_credits"); credits--; refs.push(ref); return credits; },
  grant: async (u, d, reason, ref) => { credits += d; refs.push(ref); return credits; },
};
const user = { id: "u1", email: "a@b.c" };
beforeEach(() => { credits = 1; refs = []; seen = undefined; });

test("not signed in: refused, nothing spent", async () => {
  assert.deepEqual(await handle({ photos: [photo] }, null, fakeWallet), [401, { error: "auth" }]);
  assert.deepEqual(refs, []);
});
test("a guide takes one credit and reports the balance", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify(manual) }]);
  assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [200, { guide: manual, credits: 0 }]);
  assert.match(refs[0], /^spend:/);
});
test("a failed AI call gives the credit back", async () => {
  reply = () => [429, { error: { message: "slow down", type: "rate_limit" } }];
  assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [503, { error: "busy" }]);
  assert.equal(refs[1], refs[0].replace("spend:", "refund:"));
  assert.equal(credits, 1);
});
test("photos that aren't a manual give the credit back", async () => {
  reply = () => answer("completed", [{ type: "output_text", text: JSON.stringify({ ...guide, is_manual: false }) }]);
  const [status, json] = await handle({ photos: [photo] }, user, fakeWallet);
  assert.equal(status, 200); assert.equal(json.credits, 1);
});
test("no credits: 402 and no AI call", async () => {
  credits = 0;
  assert.deepEqual(await handle({ photos: [photo] }, user, fakeWallet), [402, { error: "credits" }]);
  assert.equal(seen, undefined);
});
test("bad photos and unlisted models cost nothing", async () => {
  assert.deepEqual(await handle({ photos: [] }, user, fakeWallet), [400, { error: "photos" }]);
  assert.deepEqual(await handle({ photos: [photo], model: "gpt-6-astra-pro" }, user, fakeWallet), [400, { error: "model" }]);
  assert.deepEqual(refs, []); assert.equal(seen, undefined);
});
```

`manual` = `{ ...guide, steps: [{ number: 1, title: guide.title, text: guide.title, tip: guide.title, uses: [], figure: { photo: 1, x0: 0, y0: 0, x1: 10, y1: 10 } }] }` (one step in SCHEMA's shape). Remove `ACCESS_CODES` from the test env.

- [ ] **Step 2: Run** `npm test` → the new tests FAIL.
- [ ] **Step 3: Implement** `handle` per Interfaces; spend ref is `` `spend:${randomUUID()}` `` (`node:crypto`).
- [ ] **Step 4: Run** `npm test` → all pass (wallet, auth, convert).
- [ ] **Step 5: Commit** `git commit -am "Charge one credit per guide and give it back when no guide is made"`

---

### Task 5: Payments

**Files:**
- Create: `lib/pay.mjs`, `lib/pay.test.mjs`
- Modify: `package.json` (dep `stripe` 23.1.0)

**Interfaces:**
- Consumes: wallet `grant`.
- Produces: `payments(stripe, wallet, env = process.env)` → `{ packs, checkout, webhook }`:
  - `packs() → Promise<[{ id, credits, amount, currency }]>`: from `PACKS` order, amount/currency via `stripe.prices.retrieve`; fetched once and cached (the promise).
  - `checkout(user, priceId) → Promise<[status, json]>`: unknown id → `[400, { error: "pack" }]` with no Stripe call; else creates a `mode: "payment"` session with `line_items: [{ price, quantity: 1 }]`, `client_reference_id: user.id`, `customer_email: user.email`, `metadata: { user_id, credits }`, `success_url: PUBLIC_URL + "/?paid=1"`, `cancel_url: PUBLIC_URL + "/"` → `[200, { url }]`.
  - `webhook(raw: string, signature) → Promise<[status, json]>`: bad signature → `[400, { error: "signature" }]`; `checkout.session.completed` or `checkout.session.async_payment_succeeded` with `payment_status === "paid"` → `grant(metadata.user_id, Number(metadata.credits), "stripe", "stripe:" + session.id)`; a session without `metadata.user_id` is ignored; every verified event → `[200, { ok: true }]`.

- [ ] **Step 1: Write the failing tests.** Real `Stripe("sk_test_x", { host: "127.0.0.1", port, protocol: "http" })` against a fake server for `POST /v1/checkout/sessions` (returns `{ id: "cs_1", url: "https://checkout.test/cs_1" }`, records the form body) and `GET /v1/prices/price_a` (returns `{ id: "price_a", unit_amount: 500, currency: "myr" }`). Env object: `{ PACKS: "price_a:5", STRIPE_WEBHOOK_SECRET: "whsec_test", PUBLIC_URL: "https://example.test" }`. Fake wallet records grant calls and returns `null` for a repeated ref.

```js
test("packs carry Stripe's price", async () => assert.deepEqual(await p.packs(), [{ id: "price_a", credits: 5, amount: 500, currency: "myr" }]));
test("checkout tags the session with the maker and the credits", async () => {
  assert.deepEqual(await p.checkout(user, "price_a"), [200, { url: "https://checkout.test/cs_1" }]);
  const f = new URLSearchParams(body);
  assert.equal(f.get("line_items[0][price]"), "price_a");
  assert.equal(f.get("metadata[user_id]"), "u1");
  assert.equal(f.get("metadata[credits]"), "5");
  assert.equal(f.get("success_url"), "https://example.test/?paid=1");
});
test("an unknown pack is refused without calling Stripe", async () => { calls = 0; assert.deepEqual(await p.checkout(user, "price_x"), [400, { error: "pack" }]); assert.equal(calls, 0); });
test("a paid session adds the credits once, however often it arrives", async () => {
  const done = event("checkout.session.completed", "paid"), late = event("checkout.session.async_payment_succeeded", "paid");
  for (const ev of [done, done, late]) assert.deepEqual(await p.webhook(ev, sign(ev)), [200, { ok: true }]);
  assert.deepEqual(grants, [["u1", 5, "stripe", "stripe:cs_1"]]);
});
test("an unpaid session adds nothing", async () => {
  const ev = event("checkout.session.completed", "unpaid");
  assert.deepEqual(await p.webhook(ev, sign(ev)), [200, { ok: true }]);
  assert.deepEqual(grants, []);
});
test("a session without our metadata (e.g. `stripe trigger`) is ignored", async () => {
  const ev = event("checkout.session.completed", "paid", {});
  assert.deepEqual(await p.webhook(ev, sign(ev)), [200, { ok: true }]);
  assert.deepEqual(grants, []);
});
test("a bad signature is refused", async () => {
  const ev = event("checkout.session.completed", "paid");
  assert.deepEqual(await p.webhook(ev, "t=1,v1=bad"), [400, { error: "signature" }]);
  assert.deepEqual(grants, []);
});
```

Helpers: `event(type, payment_status, metadata = { user_id: "u1", credits: "5" })` returns the JSON string `{ id: "evt_" + n, type, data: { object: { id: "cs_1", payment_status, metadata } } }`; `sign(payload)` = `stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" })`. The fake wallet keeps a `Set` of refs and pushes to `grants` only for a new ref (as the ledger does); `grants` is reset in `beforeEach`.

- [ ] **Step 2: Run** `node --test lib/pay.test.mjs` → FAIL.
- [ ] **Step 3: Implement** with `stripe.webhooks.constructEvent(raw, signature, env.STRIPE_WEBHOOK_SECRET)`.
- [ ] **Step 4: Run** `npm test` → all pass.
- [ ] **Step 5: Commit** `git commit -m "Sell guide packs through Stripe Checkout"`

---

### Task 6: Server routes

**Files:**
- Modify: `server.mjs`

**Interfaces:**
- Consumes: `userFrom` (Task 3), `wallet` (Task 2), `handle` (Task 4), `payments` (Task 5).
- Produces (the page relies on these):
  - `GET /api/config` → `{ ai, models, auth: { url, key }, packs }` (replaces `/api/ai`)
  - `GET /api/me` → `{ email, credits }` (calls `wallet.open`) or 401 `{ error: "auth" }`
  - `POST /api/convert` (Bearer) → `handle(body, user, wallet)`
  - `POST /api/checkout` (Bearer, body `{ pack }`, ≤ 1 KB) → `checkout(user, pack)`; 401 when signed out
  - `POST /api/stripe` (raw body ≤ 1 MB) → `webhook(raw, req.headers["stripe-signature"])`
  - `userFrom` rejecting → 503 `{ error: "busy" }`

- [ ] **Step 1: Startup.** Refuse to start, naming every missing var, unless `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PACKS`, `PUBLIC_URL` are set. Create one `pg.Pool({ connectionString: DATABASE_URL })`, `const w = wallet(pool, DAILY_GUIDES)`, `const pay = payments(new Stripe(STRIPE_SECRET_KEY), w)`.
- [ ] **Step 2: Routes** per Interfaces. Factor the existing chunked body reader into `readBody(req, limit) → Promise<Buffer|null>` (null = too big → 413) and reuse it for all three POSTs.
- [ ] **Step 3: Verify with test-mode accounts** (owner's `.env.local`):
  - `npm run dev`; `curl -s localhost:4318/api/config` → packs list with amounts.
  - `curl -s -w " %{http_code}" localhost:4318/api/me` → `{"error":"auth"} 401`.
  - `stripe listen --forward-to localhost:4318/api/stripe` (put its `whsec_…` in `.env.local`, restart); `stripe trigger checkout.session.completed` → server answers 200 in the listen output.
  - `npm test` → all pass.
- [ ] **Step 4: Commit** `git commit -am "Serve sign-in, balance, checkout and the Stripe webhook"`

---

### Task 7: The page — sign in, balance, buy

**Files:**
- Modify: `public/index.html:27-41` (step 1), `:60-62` (step 3 hint)
- Modify: `public/app.js` (state, I18N, api calls), `public/site.css` (pack buttons reuse `.btn`; only add what's missing)

**Interfaces:**
- Consumes: Task 6 routes.
- Produces: no new server contract.

Behaviour:
- `loadConfig()` fetches `/api/config`, then `const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm")`; `sb = createClient(auth.url, auth.key)`. `sb.auth.onAuthStateChange` → `refreshMe()`.
- Step 1 signed out: email form → `sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + "/" } })` → show `sent`. Signed in: `who(email)`, `credits(n)`, pack buttons (`pack(n, price)` with `Intl.NumberFormat(lang, { style: "currency", currency }).format(amount / 100)`), Sign out (`sb.auth.signOut()`).
- `api()` sends `authorization: Bearer <(await sb.auth.getSession()).data.session.access_token>`; on `auth` error → `sb.auth.signOut()` and show `e_auth` in step 1.
- Pack button → `POST /api/checkout` → `location = url`.
- Back with `?paid=1`: show `paying`, poll `/api/me` every 2 s up to 10 times until credits rise, then `history.replaceState` to `/`.
- Make is enabled when signed in, credits > 0, photos chosen. Step 3 hint shows `uses`. `402 credits` → `e_credits` and scroll to packs. Successful guide updates credits from the response.
- Remove `code`, `codeOk`, `mg-code`, the access-code form and handlers, `COST` and `cost`.

Copy (exact):

| key | en | zh |
|---|---|---|
| s1 | Sign in | 登录 |
| s1p | We'll email you a sign-in link. Your first guide is free. | 我们会把登录链接发到你的邮箱。第一份教程免费。 |
| s1b | Email me a link | 发送登录链接 |
| sent(e) | Check ${e} for the sign-in link. | 登录链接已发到 ${e}，请查收邮件。 |
| who(e) | Signed in as ${e} | 已登录：${e} |
| credits(n) | n === 1 ? "1 guide left" : `${n} guides left` | 还可以做 ${n} 份教程 |
| buy | Buy guides | 购买教程次数 |
| pack(n,p) | ${n} guides · ${p} | ${n} 份教程 · ${p} |
| signout | Sign out | 退出登录 |
| uses | Each guide uses 1. If no guide is made, you get it back. | 每做一份用掉 1 次；没做成会退回。 |
| paying | Payment received. Updating your balance… | 已收到付款，正在更新次数… |
| e_auth | You've been signed out. Sign in again. | 登录已失效，请重新登录。 |
| e_credits | You have no guides left. Buy more to continue. | 教程次数用完了，购买后可继续。 |
| e_limit | That's the most guides for one day. Try again tomorrow. | 今天做的教程已达上限，请明天再试。 |
| e_pack | That pack isn't available any more. Choose another. | 这个套餐已不可用，请选择其他套餐。 |
| e_email | Enter a valid email address. | 请输入有效的邮箱地址。 |

- [ ] **Step 1: Implement** the markup, state and copy above.
- [ ] **Step 2: Browser check** (Claude runs Playwright `channel: "chrome"`; owner clicks the email link once):
  1. Signed out: step 1 shows the email form; Make disabled.
  2. After the link: `1 guide left`; packs show test-mode prices.
  3. Make a guide from `demo/drawer-cabinet/shots/manual-p1.png` + `manual-p2.png` → guide shown, `0 guides left`.
  4. Make again → `e_credits`; no AI call in the server log.
  5. Buy the first pack with card `4242 4242 4242 4242` → back on the page, `paying`, then `5 guides left` (or the pack size).
  6. Upload a photo of something that isn't a manual → not-a-manual message, balance unchanged.
  7. Both languages, light and dark, 390 px wide: no overflow; screenshots saved to the scratchpad.
- [ ] **Step 3: Commit** `git commit -am "Sign in by email, show the balance and sell packs on the upload page"`

---

### Task 8: Docs and deploy

**Files:**
- Modify: `README.md` (Run it, `.env.local` vars, Cost → pricing note, Hosting), `PRODUCT.md` (accounts replace access codes, dated)

- [ ] **Step 1: README/PRODUCT** document every env var from Global Constraints, `db/schema.sql` setup, `stripe listen` for local work, and how the owner gifts credits: `select billing.grant_credits('<user id>', 3, 'gift', 'gift:<anything unique>');`.
- [ ] **Step 2: Deploy** to the chosen host: start command `node server.mjs`, `HOST=0.0.0.0`, all env vars entered by the owner in the host dashboard (live keys only at launch), `PUBLIC_URL` = the real domain. Supabase Site URL and redirect URLs = that domain.
- [ ] **Step 3: Stripe webhook endpoint** `https://<domain>/api/stripe`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`; its signing secret → `STRIPE_WEBHOOK_SECRET`.
- [ ] **Step 4: Re-run Task 7's browser check against the deployed site** in test mode.
- [ ] **Step 5: Commit** `git commit -am "Document accounts, credits and deployment"`

## Launch checklist (owner, before switching Stripe to live)

- Phase 0 done: long-manual cost measured, pack prices set in Stripe.
- Terms, privacy and refund pages written and linked from the page footer.
- Stripe account activated with business details; live prices created; `PACKS` and keys swapped.
- Supabase custom SMTP set (the built-in sender is rate-limited to a few emails an hour).
- Own domain pointing at the host; unflatpack.vercel.app redirected there or removed.
- Accountant consulted on sales tax for digital services.
