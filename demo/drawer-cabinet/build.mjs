// node build.mjs → drawer-cabinet-light.html (main) and drawer-cabinet.html (dark).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../../vendor/anatomy/kit/lathe.mjs";
import { kitScript } from "../../vendor/anatomy/scripts/inline-kit.mjs";
import { VIEW, STEPS, PARTS, makeScene, projectionOf, place, edgesOf, orderOf } from "./scene.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, "../../vendor/anatomy/kit");

// Step 1, assembled, as the page's first paint and no-script fallback.
const scene = makeScene(1, k, G);
const P = projectionOf(scene, k);
const V = G.viewOf(P);
for (const it of scene.items) place(it, scene, scene.duration, k, P);
const { order } = orderOf(scene.items, V, edgesOf(scene.items, V));
const items = order.map((i) => `<g class="it">${scene.items[i].draw(P, V)}</g>`).join("");

const svg = k.figureSvg({
  width: VIEW.W,
  height: VIEW.H,
  label: "六抽屉铁皮移动柜的组装过程，按说明书的 12 个步骤逐步演示：挂滑轨、装底座、插背板、压胶塞、装顶板、装脚轮，再把六个抽屉折好、装上拉手和前后板，最后推进柜子。",
  body: `<g data-part="scene"><g data-part="mat">${scene.matSvg(P)}</g><g data-part="items">${items}</g></g>`,
});

const ICON = {
  prev: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  next: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`,
  replay: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>`,
  note: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v6"/><path d="M12 16.6v.1"/></svg>`,
};
const name = (code) => PARTS.find((p) => p[0] === code)[1];
const usesHtml = (st) => st.uses.map((c) => `<li><span class="cab-q">${st.qty[c] ? `${st.qty[c]}×` : "若干"}</span><b>${c}</b>${name(c)}</li>`).join("");
const countText = (sc) => sc.counts.map((c) => `${c.label} ${c.base + c.ids.length}/${c.total}`).join("　");
const s1 = STEPS[0];

const GUIDE =
  `<header class="cab-head"><h1>六抽屉移动柜</h1><p>组装说明 · 共 12 步</p></header>` +
  `<div class="cab-view"><div class="cab-stage" tabindex="0" role="group" aria-label="组装动画。点一下重播这一步，左右方向键换步骤。">` +
  `<span class="cab-num" data-text="num" aria-hidden="true">1</span>${svg}` +
  `<span class="cab-count" data-readout aria-hidden="true">${countText(scene)}</span>` +
  `<span class="cab-sr" role="status" aria-live="polite" data-status></span></div>` +
  `<div class="cab-playback"><input class="cab-scrub" type="range" min="0" max="1000" step="20" value="1000" data-scrub aria-label="这一步动画的进度">` +
  `<button type="button" class="cab-sound" data-ctl="sound" aria-label="组装音效" title="组装音效" aria-pressed="false" hidden>` +
  `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="off" d="m16 10 5 5m0-5-5 5"/><path class="on" d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></svg></button></div></div><div class="cab-side">` +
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
  `</ul><p>说明书的零件清单只有图，没有印数量；上面的数量是从装配图里数出来的。螺丝 B、D 和胶塞 E 的数量图里也看不出，动画里按每个脚轮两颗螺丝、每个拉手两颗螺丝、四个胶塞来画。灰底的是当前这一步用到的零件。</p></section>`;

const clips = Object.fromEntries(["bend", "caster", "glide", "panel", "plug", "rail", "stop", "thread", "tick"].map(name =>
  [name, readFileSync(join(HERE, "audio", name + ".wav")).toString("base64")]));
const soundScript = `const cabinetClips = ${JSON.stringify(clips)};\n` + readFileSync(join(HERE, "sound.mjs"), "utf8").replace(/^export /gm, "");

function page(theme) {
  const lit = theme === "light" ? "黑色" : "白色";
  const note =
    `<footer class="cab-note"><p>动画按纸质说明书的 12 步画成，顺序和说明书一致，比例为示意。${lit}描边的是这一步正在装的零件；垫在下面的是工作台，台面上刻着步骤号。</p>` +
    `<p>说明书没写明的地方，图里按常见做法画出，并在提示里注明：螺丝 B 和 D 各用在哪里、第 2 步里第二块侧板怎么扣上、胶塞有几个。</p></footer>`;
  const latheSource = readFileSync(join(KIT, "lathe.mjs"), "utf8").replace(/^import .*$/m, "").replace(/^export /gm, "");
  const latheScript = `const G = (() => {${latheSource}\nreturn { viewOf, scaleOf, frameAlong, pointOf, disc, prismOf, circleOf, hullOf, dot3 };})();\n`;
  const sceneSource = readFileSync(join(HERE, "scene.mjs"), "utf8").replace(/^export /gm, "");
  const sceneScript = `const S = (() => {${sceneSource}\nreturn { STEPS, PARTS, makeScene, projectionOf, place, edgesOf, orderOf };})();\n`;
  // Digits face: Noto Sans Bold, SIL OFL 1.1, subset to 0-9 × / (fonts/SOURCE.txt).
  const digits = readFileSync(join(HERE, "fonts/noto-sans-bold-digits.woff2")).toString("base64");
  const face = `@font-face{font-family:"Cab Digits";src:url(data:font/woff2;base64,${digits}) format("woff2");font-weight:700 900;unicode-range:U+30-39,U+D7,U+2F}`;
  const body = `<style>${face}${readFileSync(join(HERE, "cabinet.css"), "utf8")}</style><div class="cab">${GUIDE}</div>${PARTS_HTML}${note}`;
  return k.pageHtml({ title: "六抽屉移动柜 · 组装说明", theme, body, script: kitScript() + latheScript + sceneScript + soundScript + readFileSync(join(HERE, "live.js"), "utf8"), width: 680 });
}

for (const [theme, name] of [["light", "cabinet.html"], ["dark", "cabinet-dark.html"]]) {
  const html = page(theme).replace('<html lang="en">', '<html lang="zh-Hans">');
  writeFileSync(join(HERE, "../../public/demo", name), html);
  console.log("wrote", name, `${(html.length / 1024).toFixed(0)} KB`);
}
