import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as settle } from "node:timers/promises";
import { cabinetSound } from "../demo/drawer-cabinet/sound.mjs";

function setup(t) {
  const contexts = [];
  class AudioContext extends EventTarget {
    state = "suspended";
    constructor() {
      super();
      contexts.push(this);
    }
    setState(state) {
      this.state = state;
      this.dispatchEvent(new Event("statechange"));
    }
    async decodeAudioData() { return {}; }
    resume() {
      if (this.state === "closed") return Promise.reject(new Error("closed"));
      this.request = Promise.withResolvers();
      return this.request.promise;
    }
    async finish(state = "running") {
      if (this.state !== state) this.setState(state);
      this.request.resolve();
      await settle();
    }
  }
  globalThis.window = { AudioContext };
  t.after(() => { delete globalThis.window; });
  const button = new EventTarget();
  button.setAttribute = (name, value) => { button[name] = value; };
  button.setAttribute("aria-pressed", "false");
  const still = new EventTarget();
  still.matches = false;
  cabinetSound(button, { tick: "AA==" }, still);
  assert.equal(contexts.length, 0);
  assert.equal(button["aria-pressed"], "false");
  function tap() {
    button.dispatchEvent(new Event("click"));
    return contexts.at(-1);
  }
  function reduce(matches) {
    still.matches = matches;
    still.dispatchEvent(new Event("change"));
  }
  return { button, tap, reduce };
}

test("a second tap cancels a pending resume and a late result cannot enable sound", async t => {
  const { button, tap } = setup(t);
  const ctx = tap();
  assert.equal(button["aria-pressed"], "false");
  assert.equal(button["aria-busy"], "true");
  tap();
  assert.equal(button["aria-busy"], "false");
  await ctx.finish();
  assert.equal(button["aria-pressed"], "false");
});

test("a cancelled resume cannot enable sound while a later tap is pending", async t => {
  const { button, tap } = setup(t);
  const ctx = tap();
  const first = ctx.request;
  tap();
  assert.equal(button["aria-pressed"], "false");
  tap();
  ctx.setState("running");
  first.resolve();
  await settle();
  assert.equal(button["aria-pressed"], "false");
  await ctx.finish();
  assert.equal(button["aria-pressed"], "true");
});

test("an interruption during resume can clear before the request finishes", async t => {
  const { button, tap } = setup(t);
  const ctx = tap();
  ctx.setState("interrupted");
  await ctx.finish();
  assert.equal(button["aria-pressed"], "true");
});

for (const state of ["interrupted", "suspended"]) {
  test(`resume that leaves audio ${state} stays off and can be retried`, async t => {
    const { button, tap } = setup(t);
    const ctx = tap();
    await ctx.finish();
    assert.equal(button["aria-pressed"], "true");
    ctx.setState(state);
    assert.equal(button["aria-pressed"], "false");
    await tap().finish(state);
    assert.equal(button["aria-pressed"], "false");
    assert.equal(button.hidden, false);
    await tap().finish();
    assert.equal(button["aria-pressed"], "true");
  });
}

test("a rejected resume keeps the speaker available for another tap", async t => {
  const { button, tap } = setup(t);
  tap().request.reject(new Error("temporarily unavailable"));
  await settle();
  assert.equal(button["aria-pressed"], "false");
  assert.equal(button.hidden, false);
  await tap().finish();
  assert.equal(button["aria-pressed"], "true");
});

test("a tap replaces a closed context and ignores its late events", async t => {
  const { button, tap } = setup(t);
  const old = tap();
  await old.finish();
  old.setState("closed");
  assert.equal(button["aria-pressed"], "false");
  const next = tap();
  assert.notEqual(next, old);
  await next.finish();
  old.dispatchEvent(new Event("statechange"));
  assert.equal(button.hidden, false);
  assert.equal(button["aria-pressed"], "true");
});

test("reduced motion switches sound off and cancels any pending resume", async t => {
  const { button, tap, reduce } = setup(t);
  await tap().finish();
  assert.equal(button["aria-pressed"], "true");
  reduce(true);
  assert.equal(button["aria-pressed"], "false");
  assert.equal(button.disabled, true);
  reduce(false);
  assert.equal(button.disabled, false);
  assert.equal(button["aria-pressed"], "false");
  const ctx = tap();
  reduce(true);
  reduce(false);
  await ctx.finish();
  assert.equal(button["aria-pressed"], "false");
});
