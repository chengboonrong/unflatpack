import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { templateHtml } from "../guide/build.mjs";

const MARK = '<script type="application/json" id="guide-data">null</script>';
const html = templateHtml();

test("the committed template is up to date", () => {
  assert.equal(html, readFileSync(new URL("../public/guide.html", import.meta.url), "utf8"), "run npm run guide:build");
});

test("the template has the data slot once and loads no URLs", () => {
  assert.equal(html.split(MARK).length - 1, 1);
  assert.doesNotMatch(html, /src="http|href="http|@import/);
});

test("the template carries the language toggle", () => {
  assert.ok(html.includes('data-c="lang"'));
});
