// node build-ai.mjs [scene.json] → ai-scene.mjs, ai-cabinet.html, stills-ai.html (+ stills-demo.html).
// A copy of demo/drawer-cabinet/build.mjs with the scene swapped and the cabinet-specific copy taken from the JSON.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const WT = "/Users/chrischeng/unflatpack-worktrees/paid-web";
const DEMO = `${WT}/demo/drawer-cabinet`, KIT = `${WT}/vendor/anatomy/kit`;
const HERE = new URL(".", import.meta.url).pathname;
const k = await import(`${KIT}/iso-kit.mjs`);
const G = await import(`${KIT}/lathe.mjs`);
const { kitScript } = await import(`${WT}/vendor/anatomy/scripts/inline-kit.mjs`);

const DATA = JSON.parse(readFileSync(join(HERE, process.argv[2] ?? "scene.json"), "utf8"));
writeFileSync(join(HERE, "ai-scene.mjs"), readFileSync(join(HERE, "scene-generic.mjs"), "utf8").replace("__DATA__", JSON.stringify(DATA)));
const { VIEW, STEPS, PARTS, makeScene, projectionOf, place, edgesOf, orderOf } = await import(join(HERE, `ai-scene.mjs?${Date.now()}`));

function stepSvg(n, at = "end") {
  const scene = makeScene(n, k, G);
  const P = projectionOf(scene, k);
  const V = G.viewOf(P);
  for (const it of scene.items) place(it, scene, at === "end" ? scene.duration : 0, k, P);
  const { order } = orderOf(scene.items, V, edgesOf(scene.items, V));
  const items = order.map((i) => { const it = scene.items[i]; const [dx, dy] = k.iso(it.offset, P).map((v, j) => v - k.iso([0, 0, 0], P)[j]); return `<g class="it" transform="translate(${dx} ${dy})">${it.draw(P, V)}</g>`; }).join("");
  return { scene, svg: k.figureSvg({ width: VIEW.W, height: VIEW.H, label: STEPS[n - 1].title, body: `<g data-part="scene"><g data-part="mat">${scene.matSvg(P)}</g><g data-part="items">${items}</g></g>` }) };
}
const { scene, svg } = stepSvg(1);
const N = STEPS.length;

const ICON = {
  prev: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  next: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`,
  replay: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>`,
  note: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v6"/><path d="M12 16.6v.1"/></svg>`,
};
const name = (code) => PARTS.find((p) => p[0] === code)?.[1] ?? "";
const usesHtml = (st) => st.uses.map((c) => `<li><span class="cab-q">${st.qty[c] ? `${st.qty[c]}×` : "若干"}</span><b>${c}</b>${name(c)}</li>`).join("");
const countText = (sc) => sc.counts.map((c) => `${c.label} ${c.base + c.ids.length}/${c.total}`).join("　");
const s1 = STEPS[0];

const GUIDE =
  `<header class="cab-head"><h1>${DATA.product}</h1><p>组装说明 · 共 ${N} 步 · AI 生成</p></header>` +
  `<div class="cab-view"><div class="cab-stage" tabindex="0" role="group" aria-label="组装动画。点一下重播这一步，左右方向键换步骤。">` +
  `<span class="cab-num" data-text="num" aria-hidden="true">1</span>${svg}` +
  `<span class="cab-count" data-readout aria-hidden="true">${countText(scene)}</span>` +
  `<span class="cab-sr" role="status" aria-live="polite" data-status></span></div>` +
  `<input class="cab-scrub" type="range" min="0" max="1000" value="1000" data-scrub aria-label="这一步动画的进度"></div><div class="cab-side">` +
  `<section class="cab-text" aria-labelledby="cab-title">` +
  `<h2 class="cab-title" id="cab-title" data-text="title">${s1.title}</h2>` +
  `<ul class="cab-uses" aria-label="这一步用到的零件" data-text="uses">${usesHtml(s1)}</ul>` +
  `<p class="cab-body" data-text="body">${s1.text}</p>` +
  `<p class="cab-tip">${ICON.note}<span data-text="tip">${s1.tip}</span></p></section>` +
  `<nav class="cab-steps" aria-label="选择步骤">${STEPS.map((s, i) => `<button type="button" data-step="${i + 1}" aria-label="第 ${i + 1} 步：${s.title}"${i ? "" : ' aria-current="step"'}>${i + 1}</button>`).join("")}</nav>` +
  `<div class="cab-bar">` +
  `<button type="button" class="cab-btn" data-ctl="prev" disabled>${ICON.prev}<span>上一步</span></button>` +
  `<button type="button" class="cab-btn cab-btn-plain" data-ctl="replay" aria-keyshortcuts="R">${ICON.replay}<span>重播</span></button>` +
  `<button type="button" class="cab-btn cab-btn-go" data-ctl="next"><span>下一步</span>${ICON.next}</button>` +
  `</div></div>`;

const qty = (q) => (q ? `${q}×` : "若干");
const PARTS_HTML =
  `<section class="cab-parts" aria-labelledby="cab-parts-title"><h2 id="cab-parts-title">零件清单</h2><ul>` +
  PARTS.map(([code, nm, q]) => `<li data-part-row="${code}"><span class="cab-q">${qty(q)}</span><b>${code}</b><span>${nm}</span></li>`).join("") +
  `</ul></section>`;

const latheSource = readFileSync(join(KIT, "lathe.mjs"), "utf8").replace(/^import .*$/m, "").replace(/^export /gm, "");
const latheScript = `const G = (() => {${latheSource}\nreturn { viewOf, scaleOf, frameAlong, pointOf, disc, prismOf, circleOf, hullOf, dot3 };})();\n`;
const sceneSource = readFileSync(join(HERE, "ai-scene.mjs"), "utf8").replace(/^export /gm, "");
const sceneScript = `const S = (() => {${sceneSource}\nreturn { STEPS, PARTS, makeScene, projectionOf, place, edgesOf, orderOf };})();\n`;
const digits = readFileSync(join(DEMO, "fonts/noto-sans-bold-digits.woff2")).toString("base64");
const face = `@font-face{font-family:"Cab Digits";src:url(data:font/woff2;base64,${digits}) format("woff2");font-weight:700 900;unicode-range:U+30-39,U+D7,U+2F}`;
const css = readFileSync(join(DEMO, "cabinet.css"), "utf8");
const note = `<footer class="cab-note"><p>这一版由 AI 从两张说明书照片生成场景数据（零件形状、位置、每步的动作和文字），再用手工演示的同一套渲染器画出。</p></footer>`;
const body = `<style>${face}${css}</style><div class="cab">${GUIDE}</div>${PARTS_HTML}${note}`;
const html = k.pageHtml({ title: `${DATA.product} · AI 版`, theme: "light", body, script: kitScript() + latheScript + sceneScript + readFileSync(join(HERE, "live.js"), "utf8"), width: 680 })
  .replace('<html lang="en">', '<html lang="zh-Hans">');
writeFileSync(join(HERE, "ai-cabinet.html"), html);
console.log("wrote ai-cabinet.html", `${(html.length / 1024).toFixed(0)} KB`, `${N} steps`);

// Contact sheets of each step's start and end pose, for checking by eye (and headless screenshots).
const sheet = (title, list) => k.pageHtml({ title, theme: "light", width: 1240, body: `<style>.g{display:grid;grid-template-columns:1fr 1fr;gap:8px}.g figure{margin:0;border:1px solid #ddd}.g figcaption{font:13px sans-serif;padding:4px}</style><div class="g">${list.join("")}</div>` });
const fig = (cap, s) => `<figure><figcaption>${cap}</figcaption>${s}</figure>`;
const ai = [];
for (let n = 1; n <= N; n++) {
  const a = stepSvg(n, "start"), b = stepSvg(n, "end");
  ai.push(fig(`${n} start · ${STEPS[n - 1].title}`, a.svg), fig(`${n} end · ${b.scene.items.length} items, ${Object.keys(b.scene.movers).length} movers, ${b.scene.duration.toFixed(1)} s`, b.svg));
  console.log(`step ${String(n).padStart(2)}: ${b.scene.items.length} items, ${Object.keys(b.scene.movers).length} movers, ${b.scene.duration.toFixed(1)} s · ${STEPS[n - 1].title}`);
}
writeFileSync(join(HERE, "stills-ai.html"), sheet("AI stills", ai));
