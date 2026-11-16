// Credit ledger over db/schema.sql. `db` is a pg.Pool or a PGlite: both answer query(text, params) -> { rows }.
export function wallet(db, daily = 20) {
  const one = async (text, params) => (await db.query(text, params)).rows[0].b;
  const balance = async (id) =>
    (await db.query("select balance as b from billing.wallets where user_id = $1", [id])).rows[0]?.b ?? 0;
  const grant = (id, delta, reason, ref) =>
    one("select billing.grant_credits($1, $2, $3, $4) as b", [id, delta, reason, ref]);
  return {
    balance,
    grant,
    spend: (id, ref) => one("select billing.spend_credit($1, $2, $3) as b", [id, ref, daily]),
    async open(id) {
      await grant(id, 1, "signup", "signup:" + id);
      return balance(id);
    },
  };
}
