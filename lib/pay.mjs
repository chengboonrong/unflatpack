// Guide packs sold through Stripe Checkout. Prices and currency live in Stripe; PACKS="price_id:credits,..." maps them to credits.
export function payments(stripe, wallet, env = process.env) {
  const credits = new Map((env.PACKS ?? "").split(",").filter(Boolean).map((s) => {
    const [id, n] = s.trim().split(":");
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
        return [400, { error: "signature" }];
      }
      const s = event.data.object;
      if (paid.has(event.type) && s.payment_status === "paid" && s.metadata?.user_id)
        await wallet.grant(s.metadata.user_id, Number(s.metadata.credits), "stripe", "stripe:" + s.id);
      return [200, { ok: true }];
    },
  };
}
