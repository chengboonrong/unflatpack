// Guide packs sold through Stripe Checkout. Prices and currency live in Stripe; PACKS="price_id:credits,..." maps them to credits.
// Throws on a bad PACKS, so the server refuses to start rather than sell a pack that credits nothing.
export function payments(stripe, wallet, env = process.env) {
  const entries = (env.PACKS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!entries.length) throw new Error("PACKS must list at least one price_id:credits, e.g. price_abc:5");
  const bad = entries.find((s) => !/^price_\w+:[1-9]\d*$/.test(s));
  if (bad) throw new Error(`PACKS entry "${bad}" must be price_id:credits, e.g. price_abc:5`);
  const credits = new Map(entries.map((s) => {
    const [id, n] = s.split(":");
    return [id, Number(n)];
  }));
  let cached;
  const packs = () =>
    (cached ??= Promise.all([...credits].map(async ([id, n]) => {
      const price = await stripe.prices.retrieve(id);
      return { id, credits: n, amount: price.unit_amount, currency: price.currency };
    })).catch((e) => {
      cached = undefined; // Stripe down at boot: retry on the next call
      throw e;
    }));
  const paid = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded"]);
  return {
    packs,
    async checkout(user, priceId) {
      if (!credits.has(priceId)) return [400, { error: "pack" }];
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: priceId, quantity: 1 }],
        client_reference_id: user.id,
        customer_email: user.email,
        metadata: { user_id: user.id, credits: String(credits.get(priceId)) },
        success_url: env.PUBLIC_URL + "/?paid=1",
        cancel_url: env.PUBLIC_URL + "/",
      });
      return [200, { url: session.url }];
    },
    async webhook(raw, signature) {
      let event;
      try {
        event = stripe.webhooks.constructEvent(raw, signature, env.STRIPE_WEBHOOK_SECRET);
      } catch {
        console.error("[stripe] bad webhook signature");
        return [400, { error: "signature" }];
      }
      const s = event.data.object;
      if (paid.has(event.type) && s.payment_status === "paid" && s.metadata?.user_id)
        await wallet.grant(s.metadata.user_id, Number(s.metadata.credits), "stripe", "stripe:" + s.id);
      return [200, { ok: true }];
    },
  };
}
