import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import Stripe from "stripe";
import { payments } from "./pay.mjs";

const user = { id: "u1", email: "m@example.test" };
const env = { PACKS: "price_a:5", STRIPE_WEBHOOK_SECRET: "whsec_test", PUBLIC_URL: "https://example.test" };
let server, stripe, p, body, calls, grants, refs, priceFails, n = 0;

const wallet = {
  async grant(id, delta, reason, ref) {
    if (refs.has(ref)) return null;
    refs.add(ref);
    grants.push([id, delta, reason, ref]);
    return delta;
  },
};
const event = (type, payment_status, metadata = { user_id: "u1", credits: "5" }) =>
  JSON.stringify({ id: "evt_" + ++n, type, data: { object: { id: "cs_1", payment_status, metadata } } });
const sign = (payload) => stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" });

before(async () => {
  server = createServer((req, res) => {
    calls++;
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      if (req.method === "POST" && req.url === "/v1/checkout/sessions") {
        body = raw;
        res.end(JSON.stringify({ id: "cs_1", url: "https://checkout.test/cs_1" }));
      } else if (req.method === "GET" && req.url === "/v1/prices/price_a") {
        if (priceFails) return res.writeHead(500).end(JSON.stringify({ error: { message: "down" } }));
        res.end(JSON.stringify({ id: "price_a", unit_amount: 500, currency: "myr" }));
      } else res.writeHead(404).end(JSON.stringify({ error: { message: "nope" } }));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  stripe = new Stripe("sk_test_x", { host: "127.0.0.1", port: server.address().port, protocol: "http", maxNetworkRetries: 0 });
});
after(() => server.close());
beforeEach(() => {
  p = payments(stripe, wallet, env);
  grants = [];
  refs = new Set();
  calls = 0;
  priceFails = false;
});

test("packs carry Stripe's price", async () => assert.deepEqual(await p.packs(), [{ id: "price_a", credits: 5, amount: 500, currency: "myr" }]));

test("packs are fetched once", async () => {
  await p.packs();
  await p.packs();
  assert.equal(calls, 1);
});

test("packs retry after Stripe was down", async () => {
  priceFails = true;
  await assert.rejects(p.packs());
  priceFails = false;
  assert.deepEqual(await p.packs(), [{ id: "price_a", credits: 5, amount: 500, currency: "myr" }]);
});

test("checkout tags the session with the maker and the credits", async () => {
  assert.deepEqual(await p.checkout(user, "price_a"), [200, { url: "https://checkout.test/cs_1" }]);
  const f = new URLSearchParams(body);
  assert.equal(f.get("mode"), "payment");
  assert.equal(f.get("line_items[0][price]"), "price_a");
  assert.equal(f.get("line_items[0][quantity]"), "1");
  assert.equal(f.get("client_reference_id"), "u1");
  assert.equal(f.get("customer_email"), "m@example.test");
  assert.equal(f.get("metadata[user_id]"), "u1");
  assert.equal(f.get("metadata[credits]"), "5");
  assert.equal(f.get("success_url"), "https://example.test/?paid=1");
  assert.equal(f.get("cancel_url"), "https://example.test/");
});

test("an unknown pack is refused without calling Stripe", async () => {
  assert.deepEqual(await p.checkout(user, "price_x"), [400, { error: "pack" }]);
  assert.equal(calls, 0);
});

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

test("a bad signature is refused and logged", async () => {
  const ev = event("checkout.session.completed", "paid");
  const lines = [];
  const log = console.error;
  console.error = (l) => lines.push(l);
  try {
    assert.deepEqual(await p.webhook(ev, "t=1,v1=bad"), [400, { error: "signature" }]);
  } finally { console.error = log; }
  assert.deepEqual(lines, ["[stripe] bad webhook signature"]);
  assert.deepEqual(grants, []);
});

test("PACKS must be price_id:credits entries, at least one", () => {
  for (const PACKS of [undefined, "", " , ", "price_a:5x", "price_a", "price_a:0", "prod_a:5", "price_a:5,price_b:-1"])
    assert.throws(() => payments(stripe, wallet, { ...env, PACKS }), /PACKS/, String(PACKS));
  assert.throws(() => payments(stripe, wallet, { ...env, PACKS: "price_a:5,price_b:2.5" }), /"price_b:2\.5"/);
  assert.doesNotThrow(() => payments(stripe, wallet, { ...env, PACKS: "price_a:5, price_b:15" }));
});
