import { test } from "node:test";
import assert from "node:assert/strict";
import { cabinetSound } from "../demo/drawer-cabinet/sound.mjs";

test("cabinet sound starts off and can be re-enabled with one tap after an interruption", (t) => {
  let context;
  class AudioContext extends EventTarget {
    constructor() {
      super();
      context = this;
    }
    async resume() {
      this.state = "running";
      this.dispatchEvent(new Event("statechange"));
    }
  }
  globalThis.window = { AudioContext };
  t.after(() => { delete globalThis.window; });
  const button = new EventTarget();
  button.setAttribute = (name, value) => { button[name] = value; };
  cabinetSound(button, {});
  assert.equal(context, undefined);

  button.dispatchEvent(new Event("click"));
  assert.equal(button["aria-pressed"], "true");
  for (const state of ["interrupted", "suspended"]) {
    context.state = state;
    context.dispatchEvent(new Event("statechange"));
    assert.equal(button["aria-pressed"], "false", state);
    assert.equal(button.hidden, false);
    button.dispatchEvent(new Event("click"));
    assert.equal(context.state, "running");
    assert.equal(button["aria-pressed"], "true");
  }
});
