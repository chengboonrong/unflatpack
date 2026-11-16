import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { wallet } from "./wallet.mjs";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
let w;

before(async () => {
  const db = new PGlite();
  await db.exec("create schema auth; create table auth.users (id uuid primary key);");
  await db.query("insert into auth.users (id) values ($1), ($2)", [A, B]);
  await db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  w = wallet(db, 3);
});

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
  await w.spend(A, "spend:3"); await w.spend(A, "spend:4"); // spend:1 was the first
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
