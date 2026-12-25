// The guide page's runtime: the demo's live.js, with the steps, parts and words taken from the scene in #guide-data
// and a zh/en switch. K (iso-kit), G (lathe) and makeGuide (guide/scene.mjs) are inlined before it by guide/build.mjs.
(() => {
  let data = null, S = null;
  try {
    data = JSON.parse(document.getElementById("guide-data").textContent);
    if (data && Array.isArray(data.steps) && data.steps.length) S = makeGuide(data);
  } catch {}
  if (!S) { document.querySelector(".cab-empty").hidden = false; return; }

  const T = {
    zh: {
      guide: "组装说明", sub: (n) => `组装说明 · 共 ${n} 步`, other: "English",
      prev: "上一步", next: "下一步", replay: "重播", parts: "零件清单", first: "开始之前", tools: "工具", notes: "关于这份说明",
      step: (n) => `第 ${n} 步`, printed: (p) => `说明书上的第 ${p} 步`, status: (i, n, t) => `第 ${i} 步，共 ${n} 步：${t}`,
      steps: "选择步骤", uses: "这一步用到的零件", figure: "组装动画",
      stage: "组装动画。点一下重播这一步，左右方向键换步骤。", stageStill: "组装图。左右方向键换步骤。", scrub: "这一步动画的进度",
      foot: "根据纸质说明书的照片生成，动画的比例为示意。如有出入，以纸质说明书为准。",
      colon: "：", list: "、", gap: "　",
    },
    en: {
      guide: "Assembly guide", sub: (n) => `Assembly guide · ${n} ${n === 1 ? "step" : "steps"}`, other: "中文",
      prev: "Back", next: "Next", replay: "Replay", parts: "Parts", first: "Before you start", tools: "Tools", notes: "About this guide",
      step: (n) => `Step ${n}`, printed: (p) => `Step ${p} in the manual`, status: (i, n, t) => `Step ${i} of ${n}: ${t}`,
      steps: "Steps", uses: "Parts for this step", figure: "Assembly animation",
      stage: "Assembly animation. Tap to replay this step; use the arrow keys to change steps.", stageStill: "Assembly diagram. Use the arrow keys to change steps.", scrub: "Progress of this step's animation",
      foot: "Made from photos of the paper manual; the animations are not to scale. If anything differs, follow the paper manual.",
      colon: ": ", list: ", ", gap: " · ",
    },
  };
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} };
  let lang = keep("guide-lang") || keep("mg-lang");
  if (lang !== "zh" && lang !== "en") lang = /^zh/i.test(navigator.language) ? "zh" : "en";
  const tx = (p) => (p && typeof p === "object" && (p[lang] || p.zh || p.en)) || "";
  const list = (a) => (Array.isArray(a) ? a : []);
  const el = (tag, cls, s) => { const e = document.createElement(tag); if (cls) e.className = cls; if (s != null) e.textContent = s; return e; };
  const WARN = '<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/></svg>';

  const NS = "http://www.w3.org/2000/svg";
  const LEAD = 0.35;
  const N = S.STEPS.length;

  const root = document.querySelector(".cab");
  const stage = root.querySelector(".cab-stage");
  const text = Object.fromEntries([...document.querySelectorAll("[data-text]")].map((e) => [e.dataset.text, e]));
  text.num.insertAdjacentHTML("afterend", K.figureSvg({ width: S.VIEW.W, height: S.VIEW.H, label: "", body: '<g data-part="scene"><g data-part="mat"></g><g data-part="items"></g></g>' }));
  const svg = stage.querySelector("svg");
  const layer = svg.querySelector("[data-part=scene]");
  const matG = svg.querySelector("[data-part=mat]");
  const itemsG = svg.querySelector("[data-part=items]");
  const readout = root.querySelector("[data-readout]");
  const status = root.querySelector("[data-status]");
  const ctl = Object.fromEntries([...document.querySelectorAll("[data-c]")].map((b) => [b.dataset.c, b]));
  const scrub = root.querySelector("[data-scrub]");
  const stepButtons = S.STEPS.map((s) => {
    const b = el("button", "", String(s.n));
    b.type = "button";
    b.addEventListener("click", () => go(s.n));
    return b;
  });
  text.steps.replaceChildren(...stepButtons);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");

  let n = 1, scene, P, V, fixed = [], lastOrder = "";
  let t = 0, playing = false, visible = true, raf = 0, last = 0, fade = 0;

  // A step's qty is a number (0 = not known); a part's is the printed string ("" = not known).
  const qty = (q) => (/^[1-9]\d*$/.test(String(q)) ? `${q}×` : typeof q === "string" ? q : "");
  function row(code, q, name) {
    const li = el("li");
    li.append(el("span", "cab-q", qty(q)), el("b", "", code), el("span", "", name));
    return li;
  }
  const partName = (code) => tx(S.PARTS.find((p) => p[0] === code)?.[1]);

  // Every word that doesn't change with the step, in the chosen language.
  function chrome() {
    const c = T[lang], product = tx(data.title);
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
    document.title = product ? `${product} · ${c.guide}` : c.guide;
    text.product.textContent = product || c.guide;
    text.sub.textContent = c.sub(N);
    ctl.lang.textContent = c.other;
    ctl.lang.lang = lang === "zh" ? "en" : "zh-Hans";
    for (const k of ["prev", "next", "replay"]) ctl[k].querySelector("span").textContent = c[k];
    stage.setAttribute("aria-label", still.matches ? c.stageStill : c.stage);
    stage.toggleAttribute("data-still", still.matches);
    ctl.replay.disabled = still.matches;
    svg.setAttribute("aria-label", product ? `${product}${c.colon}${c.figure}` : c.figure);
    scrub.setAttribute("aria-label", c.scrub);
    text.steps.setAttribute("aria-label", c.steps);
    text.uses.setAttribute("aria-label", c.uses);
    stepButtons.forEach((b, i) => b.setAttribute("aria-label", `${c.step(i + 1)}${c.colon}${tx(S.STEPS[i].title)}`));

    const first = [], warn = list(data.warnings).map(tx).filter(Boolean), tools = list(data.tools).map(tx).filter(Boolean);
    if (warn.length || tools.length) {
      const ul = el("ul");
      for (const w of warn) { const li = el("li"); li.innerHTML = WARN; li.append(el("span", "", w)); ul.append(li); }
      if (tools.length) ul.append(el("li", "", `${c.tools}${c.colon}${tools.join(c.list)}`));
      first.push(el("h3", "", c.first), ul);
    }
    text.first.replaceChildren(...first);

    const out = [];
    if (S.PARTS.length) {
      const h = el("h2", "", c.parts);
      h.id = "cab-parts-title";
      const ul = el("ul");
      for (const [code, name, q] of S.PARTS) { const r = row(code, q, tx(name)); r.dataset.partRow = code; ul.append(r); }
      out.push(h, ul);
      text.list.setAttribute("aria-labelledby", "cab-parts-title");
    } else {
      text.list.removeAttribute("aria-labelledby");
    }
    const notes = list(data.notes).map(tx).filter(Boolean);
    if (notes.length) {
      const ul = el("ul", "cab-notes");
      for (const x of notes) ul.append(el("li", "", x));
      out.push(el("h2", "", c.notes), ul);
    }
    text.list.replaceChildren(...out);
    text.list.hidden = !out.length;
    text.foot.textContent = c.foot;
    words();
    if (scene) frame();
  }

  // The words of the current step.
  function words() {
    const c = T[lang], st = S.STEPS[n - 1];
    text.num.textContent = String(n);
    text.printed.textContent = st.printed && st.printed !== String(n) ? c.printed(st.printed) : "";
    text.printed.hidden = !text.printed.textContent;
    text.title.textContent = tx(st.title);
    text.uses.replaceChildren(...st.uses.map((u) => row(u.code, u.qty, partName(u.code))));
    text.uses.hidden = !st.uses.length;
    text.body.textContent = tx(st.text);
    text.tip.textContent = tx(st.tip);
    text.tipwrap.hidden = !text.tip.textContent;
    text.first.hidden = n !== 1;
    const on = new Set(st.uses.map((u) => u.code));
    document.querySelectorAll("[data-part-row]").forEach((r) => (on.has(r.dataset.partRow) ? r.setAttribute("data-on", "") : r.removeAttribute("data-on")));
    status.textContent = c.status(n, N, tx(st.title));
  }

  function load(step) {
    n = step;
    scene = S.makeScene(n, K, G);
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
    stepButtons.forEach((b, i) => (i + 1 === n ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    ctl.prev.disabled = n === 1;
    ctl.next.disabled = n === N;
    words();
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
        if (it.hold) K.holdStill(it.el, [dx, dy]); // screws: keep the shank clip still so the screw sinks into its hole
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
    readout.textContent = scene.counts.map((c) => `${tx(c.label)} ${c.base + c.ids.filter((id) => arrived(id, tt)).length}/${c.total}`).join(T[lang].gap);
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
      t += dt;
      if (t >= scene.duration) { t = scene.duration; playing = false; }
      frame();
    }
    if (playing && visible) raf = requestAnimationFrame(tick);
  }
  function run() {
    if (!raf && visible && playing) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  function go(step) {
    if (step === n && !fade) return;
    n = step;
    ctl.prev.disabled = n === 1;
    ctl.next.disabled = n === N;
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start", behavior: still.matches ? "auto" : "smooth" });
    if (still.matches) { load(step); return; }
    clearTimeout(fade);
    layer.setAttribute("data-fade", "");
    fade = setTimeout(() => { fade = 0; load(n); layer.removeAttribute("data-fade"); run(); }, 180);
  }
  function replay() {
    if (still.matches) return;
    t = -LEAD; playing = true; run();
  }

  ctl.prev.addEventListener("click", () => n > 1 && go(n - 1));
  ctl.next.addEventListener("click", () => n < N && go(n + 1));
  ctl.replay.addEventListener("click", replay);
  ctl.lang.addEventListener("click", () => { lang = lang === "zh" ? "en" : "zh"; keep("guide-lang", lang); keep("mg-lang", lang); chrome(); });
  stage.addEventListener("click", replay);
  scrub.addEventListener("input", () => {
    playing = false;
    t = (Number(scrub.value) / 1000) * scene.duration;
    frame();
  });
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key;
    const onNav = e.target === stage || (e.target instanceof Node && text.steps.contains(e.target));
    if (k === "ArrowRight" || (onNav && k === "PageDown")) { if (n < N) go(n + 1); }
    else if (k === "ArrowLeft" || (onNav && k === "PageUp")) { if (n > 1) go(n - 1); }
    else if (onNav && k === "Home") { if (n !== 1) go(1); }
    else if (onNav && k === "End") { if (n !== N) go(N); }
    else if (k === "r" || k === "R" || ((k === " " || k === "Enter") && e.target === stage)) replay();
    else return;
    e.preventDefault();
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) run(); }).observe(stage);
  still.addEventListener("change", () => { chrome(); load(n); });
  const theme = () => (document.body.dataset.theme = dark.matches ? "dark" : "light");
  dark.addEventListener("change", theme);

  theme();
  root.hidden = text.foot.parentElement.hidden = false;
  chrome();
  try { load(1); } catch {
    root.hidden = text.foot.parentElement.hidden = text.list.hidden = true;
    document.querySelector(".cab-empty").hidden = false;
    return;
  }
  run();
})();
