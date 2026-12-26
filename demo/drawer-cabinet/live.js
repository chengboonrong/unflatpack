const K = { iso, pathOf, slabOf, cylinder, solidSvg, lineSvg, dotsSvg, faceTextSvg, topMatrix, haloOf, planOutline, insetPlan, corners, ring, topTicks, boxCorners, fitProjection, depthOf };
const NS = "http://www.w3.org/2000/svg";
const LEAD = 0.35;

const root = document.querySelector(".cab");
const stage = root.querySelector(".cab-stage");
const svg = stage.querySelector("svg");
const layer = svg.querySelector("[data-part=scene]");
const matG = svg.querySelector("[data-part=mat]");
const itemsG = svg.querySelector("[data-part=items]");
const readout = root.querySelector("[data-readout]");
const status = root.querySelector("[data-status]");
const stepButtons = [...root.querySelectorAll("[data-step]")];
const ctl = Object.fromEntries([...root.querySelectorAll("[data-ctl]")].map((b) => [b.dataset.ctl, b]));
const scrub = root.querySelector("[data-scrub]");
const text = Object.fromEntries([...root.querySelectorAll("[data-text]")].map((e) => [e.dataset.text, e]));
const partRows = [...document.querySelectorAll("[data-part-row]")];
const stepsNav = root.querySelector(".cab-steps");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const sound = cabinetSound(ctl.sound, cabinetClips);

let n = 1, scene, cues, P, V, fixed = [], lastOrder = "";
let t = 0, playing = false, visible = true, raf = 0, last = 0, fade = 0;

function syncMotion() {
  stage.setAttribute("aria-label", still.matches ? "组装图。左右方向键换步骤。" : "组装动画。点一下重播这一步，左右方向键换步骤。");
  stage.toggleAttribute("data-still", still.matches);
  ctl.replay.disabled = still.matches;
  ctl.sound.disabled = still.matches;
}

function load(step) {
  n = step;
  scene = S.makeScene(n, K, G);
  cues = cabinetCues(scene);
  P = S.projectionOf(scene, K);
  V = G.viewOf(P);
  matG.innerHTML = scene.matSvg(P);
  itemsG.textContent = "";
  for (const it of scene.items) {
    it.el = document.createElementNS(NS, "g");
    it.el.setAttribute("class", "it");
    if (!it.dyn) it.el.innerHTML = it.draw(P, V);
    it.moving = !!(it.mover || it.dyn);
    S.place(it, scene, scene.duration, K, P);
  }
  fixed = S.edgesOf(scene.items, V);
  lastOrder = "";
  t = still.matches ? scene.duration : -LEAD;
  playing = !still.matches;
  frame(true);
  const st = S.STEPS[n - 1];
  text.num.textContent = String(n);
  text.title.textContent = st.title;
  text.body.textContent = st.text;
  text.tip.textContent = st.tip;
  text.uses.innerHTML = st.uses.map((code) => `<li><span class="cab-q">${st.qty[code] ? `${st.qty[code]}×` : "若干"}</span><b>${code}</b>${S.PARTS.find((r) => r[0] === code)[1]}</li>`).join("");
  stepButtons.forEach((b) => (Number(b.dataset.step) === n ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  partRows.forEach((r) => (st.uses.includes(r.dataset.partRow) ? r.setAttribute("data-on", "") : r.removeAttribute("data-on")));
  ctl.prev.disabled = n === 1;
  ctl.next.disabled = n === 12;
  status.textContent = `第 ${n} 步：${st.title}`;
}

function frame(force = false) {
  const tt = Math.max(0, Math.min(scene.duration, t));
  for (const it of scene.items) {
    if (!it.moving) continue;
    S.place(it, scene, tt, K, P);
    if (it.dyn) it.el.innerHTML = it.draw(P, V, tt);
    else {
      const [dx, dy] = K.iso(it.offset, P).map((v, i) => v - K.iso([0, 0, 0], P)[i]);
      if (dx || dy) it.el.setAttribute("transform", `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);
      else it.el.removeAttribute("transform");
      if (it.hold) holdStill(it.el, [dx, dy]);
    }
  }
  const { order } = S.orderOf(scene.items, V, fixed.concat(S.edgesOf(scene.items, V, true)));
  const key = order.join(",");
  if (force || key !== lastOrder) {
    for (const i of order) itemsG.appendChild(scene.items[i].el);
    lastOrder = key;
  }
  const p = Math.round((tt / scene.duration) * 1000);
  scrub.value = String(p);
  scrub.setAttribute("aria-valuetext", `${Math.round(p / 10)}%`);
  scrub.style.setProperty("--p", `${p / 10}%`);
  readout.textContent = scene.counts.map((c) => `${c.label}\u00a0${c.base + c.ids.filter((id) => arrived(id, tt)).length}/${c.total}`).join("\u3000");
}

function arrived(id, tt) {
  const m = scene.movers[id];
  if (m) return tt >= m.keys[m.keys.length - 1][0] - 1e-6;
  const it = scene.items.find((x) => x.id === id);
  return !it?.span || tt >= it.span[1] - 1e-6;
}

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (playing) {
    const from = t;
    t += dt;
    if (t >= scene.duration) { t = scene.duration; playing = false; }
    frame();
    if (visible && !fade) sound.frame(cues, from, t);
  }
  if (playing && visible) raf = requestAnimationFrame(tick);
}
function run() {
  if (!raf && visible && playing) { last = performance.now(); raf = requestAnimationFrame(tick); }
}

function go(step) {
  if (step === n && !fade) return;
  sound.stop();
  n = step;
  ctl.prev.disabled = n === 1;
  ctl.next.disabled = n === 12;
  if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start", behavior: still.matches ? "auto" : "smooth" });
  if (still.matches) { load(step); return; }
  clearTimeout(fade);
  layer.setAttribute("data-fade", "");
  fade = setTimeout(() => { fade = 0; load(n); layer.removeAttribute("data-fade"); run(); }, 180);
}
function replay() {
  if (still.matches) return;
  sound.stop();
  t = -LEAD; playing = true; run();
}

ctl.prev.addEventListener("click", () => n > 1 && go(n - 1));
ctl.next.addEventListener("click", () => n < 12 && go(n + 1));
ctl.replay.addEventListener("click", replay);
stepButtons.forEach((b) => b.addEventListener("click", () => go(Number(b.dataset.step))));
stage.addEventListener("click", replay);
scrub.addEventListener("input", () => {
  sound.stop();
  playing = false;
  t = (Number(scrub.value) / 1000) * scene.duration;
  frame();
});
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key;
  const onNav = e.target === stage || (e.target instanceof Node && stepsNav.contains(e.target));
  if (k === "ArrowRight" || (onNav && k === "PageDown")) { if (n < 12) go(n + 1); }
  else if (k === "ArrowLeft" || (onNav && k === "PageUp")) { if (n > 1) go(n - 1); }
  else if (onNav && k === "Home") { if (n !== 1) go(1); }
  else if (onNav && k === "End") { if (n !== 12) go(12); }
  else if (k === "r" || k === "R" || ((k === " " || k === "Enter") && e.target === stage)) replay();
  else return;
  e.preventDefault();
});
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) run(); else sound.stop(); }).observe(stage);
addEventListener("blur", sound.stop);
addEventListener("pagehide", sound.stop);
document.addEventListener("visibilitychange", () => { if (document.hidden) sound.stop(); });
still.addEventListener("change", () => { sound.stop(); syncMotion(); load(n); run(); });

syncMotion();
load(1);
run();
