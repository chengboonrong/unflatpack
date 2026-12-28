/* global window, document */
// One contact per counted part (not per mesh). Hinge spans and mover keys
// are the same ones used for the drawing and its live count.
export function cabinetCues(scene) {
  const cues = [];
  function group(index, clip, gain, rate = 1, motion) {
    scene.counts[index].ids.forEach((id, i) => {
      const times = scene.movers[id]?.keys.map(([t]) => t) ?? scene.items.find(it => it.id === id).span;
      const end = times.at(-1);
      const pitch = rate * [1, .94, 1.06, .98, 1.03][i % 5];
      const level = gain * [1, .87, .95, .91][i % 4];
      cues.push({ clip, start: end, gain: level, rate: pitch });
      if (motion) motion(times, level, i);
    });
  }
  function rub(clip, start, end, gain) {
    cues.push({ clip, start, end, gain });
  }
  function screws() {
    group(1, "tick", .79, 1, ([, start, end], gain) => rub("thread", start, end, gain));
  }
  switch (scene.n) {
    case 1:
      group(0, "rail", .61, 1.15);
      break;
    case 2:
      group(0, "rail", 1, .71);
      group(1, "panel", .93, .92);
      break;
    case 3:
      group(0, "panel", .85, 1, ([start, end]) => rub("glide", start, end, .98));
      break;
    case 4:
      group(0, "plug", .94);
      break;
    case 5:
      group(0, "panel", .98, .84, ([, push, press]) => rub("bend", push, press, .65));
      break;
    case 6:
      group(0, "caster", .79);
      screws();
      break;
    case 7:
      group(0, "rail", .52, .63, ([start, end]) => rub("bend", start, end, .92));
      break;
    case 8:
      group(0, "rail", .92, .9);
      screws();
      break;
    case 9:
      group(0, "panel", .79, 1.23, ([, drop]) => cues.push({ clip: "tick", start: drop, gain: .65, rate: .81 }));
      break;
    case 10:
      group(0, "panel", .74, 1.41);
      group(1, "tick", .52, .76);
      break;
    case 11:
    case 12:
      group(0, "stop", scene.n === 11 ? 1 : .82, 1, ([start, end], gain, i) => {
        // Vary the contact window inside the eased travel of adjacent drawers.
        rub("glide", start + .13, end - [.08, .02, .14, .06, .11][i], gain);
      });
  }
  return cues;
}

export function cabinetSound(button, clips, still) {
  let context, buffers, pending, enabled = false;
  const voices = new Map();
  function stop() {
    for (const voice of voices.values()) {
      if (!voice) continue;
      const { source, volume } = voice;
      volume.gain.cancelScheduledValues(context.currentTime);
      volume.gain.setTargetAtTime(0, context.currentTime, .002);
      source.stop(context.currentTime + .012);
    }
    voices.clear();
  }
  function toggle(on) {
    pending = null;
    enabled = on;
    button.setAttribute("aria-busy", "false");
    button.setAttribute("aria-pressed", String(on));
    if (!on) stop();
  }
  function syncMotion() {
    button.disabled = still.matches;
    if (still.matches) toggle(false);
  }
  if (still) {
    syncMotion();
    still.addEventListener("change", syncMotion);
  }
  button.hidden = !window.AudioContext;

  function openContext() {
    const ctx = new window.AudioContext();
    ctx.addEventListener("statechange", () => {
      if (ctx !== context) return;
      if (ctx.state === "closed" || (enabled && ctx.state !== "running")) toggle(false);
    });
    if (!buffers) {
      const decoded = Object.entries(clips).map(async ([name, data]) => {
        const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        return [name, await ctx.decodeAudioData(bytes.buffer)];
      });
      Promise.all(decoded).then(entries => {
        if (ctx === context) buffers = Object.fromEntries(entries);
      }).catch(() => {
        if (ctx !== context || ctx.state === "closed") return;
        toggle(false);
        button.hidden = true;
      });
    }
    return ctx;
  }

  button.addEventListener("click", async () => {
    if (enabled || pending) return toggle(false);
    // A second tap cancels this request, even if resume finishes much later.
    const request = {};
    pending = request;
    button.setAttribute("aria-busy", "true");
    try {
      if (!context || context.state === "closed") context = openContext();
      await context.resume();
    } catch {
      if (pending === request) toggle(false);
      return;
    }
    if (pending === request) toggle(context.state === "running");
  });

  // The animation clock can pause or advance more slowly than wall time.
  // Start impacts only on crossing, and rejoin a rub in progress at its offset.
  function frame(cues, from, to) {
    if (!enabled || !buffers || context.state !== "running" || document.hidden || !document.hasFocus()) return;
    for (const cue of cues) {
      if (to < cue.start || voices.has(cue)) continue;
      if (cue.end ? to >= cue.end : from >= cue.start) continue;
      const source = context.createBufferSource();
      const volume = context.createGain();
      source.buffer = buffers[cue.clip];
      const rate = cue.rate ?? source.buffer.duration / (cue.end - cue.start);
      source.playbackRate.value = rate;
      volume.gain.value = cue.gain;
      if (cue.end) {
        volume.gain.setValueAtTime(0, context.currentTime);
        volume.gain.linearRampToValueAtTime(cue.gain, context.currentTime + .008);
      }
      source.connect(volume).connect(context.destination);
      voices.set(cue, { source, volume });
      // Keep the cue marked as played even if audio finishes a frame early.
      source.onended = () => { if (voices.get(cue)?.source === source) voices.set(cue, null); };
      source.start(0, cue.end ? (to - cue.start) * rate : 0);
    }
  }
  return { frame, stop };
}
