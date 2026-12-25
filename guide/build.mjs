// node guide/build.mjs → public/guide.html: the page every generated guide is. public/app.js fills its data slot
// with the scene JSON. The kit, the scene module, the runtime, the CSS and the digits font are all inlined.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as lathe from "../vendor/anatomy/kit/lathe.mjs";
import { kitScript } from "../vendor/anatomy/scripts/inline-kit.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const ICON = {
  prev: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  next: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`,
  replay: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>`,
  note: `<svg class="cab-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v6"/><path d="M12 16.6v.1"/></svg>`,
};

// Empty shells: live.js fills every word from the scene, in the reader's language.
const GUIDE =
  `<header class="cab-head"><div><h1 data-text="product"></h1><p data-text="sub"></p></div>` +
  `<button class="cab-lang" type="button" data-c="lang"></button></header>` +
  `<div class="cab-view"><div class="cab-stage" tabindex="0" role="group">` +
  `<span class="cab-num" data-text="num" aria-hidden="true"></span>` +
  `<span class="cab-count" data-readout aria-hidden="true"></span>` +
  `<span class="cab-sr" role="status" aria-live="polite" data-status></span></div>` +
  `<input class="cab-scrub" type="range" min="0" max="1000" step="20" value="1000" data-scrub></div><div class="cab-side">` +
  `<section class="cab-text" aria-labelledby="cab-title">` +
  `<p class="cab-printed" data-text="printed" hidden></p>` +
  `<h2 class="cab-title" id="cab-title" data-text="title"></h2>` +
  `<ul class="cab-uses" data-text="uses"></ul>` +
  `<p class="cab-body" data-text="body"></p>` +
  `<p class="cab-tip" data-text="tipwrap">${ICON.note}<span data-text="tip"></span></p>` +
  `<div class="cab-first" data-text="first"></div></section>` +
  `<nav class="cab-steps" data-text="steps"></nav>` +
  `<div class="cab-bar">` +
  `<button type="button" class="cab-btn" data-c="prev" disabled>${ICON.prev}<span></span></button>` +
  `<button type="button" class="cab-btn cab-btn-plain" data-c="replay" aria-keyshortcuts="R">${ICON.replay}<span></span></button>` +
  `<button type="button" class="cab-btn cab-btn-go" data-c="next"><span></span>${ICON.next}</button>` +
  `</div></div>`;

export function templateHtml() {
  const latheSource = read("vendor/anatomy/kit/lathe.mjs").replace(/^import .*$/m, "").replace(/^export /gm, "");
  const latheScript = `const G = (() => {${latheSource}\nreturn { ${Object.keys(lathe).join(", ")} };})();\n`;
  const kitNames = `const K = { ${Object.keys(k).join(", ")} };\n`;
  const sceneScript = `const makeGuide = (() => {${read("guide/scene.mjs").replace(/^export /gm, "")}\nreturn makeGuide;})();\n`;
  // Digits face: Noto Sans Bold, SIL OFL 1.1, subset to 0-9 × / (demo/drawer-cabinet/fonts/SOURCE.txt).
  const digits = readFileSync(join(ROOT, "demo/drawer-cabinet/fonts/noto-sans-bold-digits.woff2")).toString("base64");
  const face = `@font-face{font-family:"Cab Digits";src:url(data:font/woff2;base64,${digits}) format("woff2");font-weight:700 900;unicode-range:U+30-39,U+D7,U+2F}`;
  const body =
    `<style>${face}${read("guide/guide.css")}</style>` +
    `<div class="cab" hidden>${GUIDE}</div>` +
    `<section class="cab-parts" data-text="list" hidden></section>` +
    `<footer class="cab-note" hidden><p data-text="foot"></p></footer>` +
    `<p class="cab-empty" hidden>这份教程没有内容。· This guide is empty.</p>` +
    `<script type="application/json" id="guide-data">null</script>`;
  const script = kitScript() + kitNames + latheScript + sceneScript + read("guide/live.js");
  return k.pageHtml({ title: "组装说明 · Assembly guide", theme: "light", body, script, width: 680 })
    .replace('<html lang="en">', '<html lang="zh-Hans">');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = templateHtml();
  writeFileSync(join(ROOT, "public/guide.html"), html);
  console.log("wrote public/guide.html", `${(html.length / 1024).toFixed(0)} KB`);
}
