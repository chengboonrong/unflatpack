import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", "vendor/", "out/", "public/personal.js", "public/demo/", "public/example/", "docs/", ".superpowers/"] },
  js.configs.recommended,
  {
    rules: {
      "no-empty": ["error", { allowEmptyCatch: true }], // storage and cache calls fail quietly on purpose
      "no-irregular-whitespace": ["error", { skipStrings: true, skipTemplates: true }], // counters use no-break and ideographic spaces
    },
  },
  { files: ["**/*.mjs", "eslint.config.js"], languageOptions: { globals: globals.node } },
  { files: ["public/**/*.js", "guide/live.js", "demo/**/live.js"], languageOptions: { sourceType: "script", globals: globals.browser } },
  // build.mjs wraps these with the kit, so they use names ESLint can't see and may reuse window names like `status`
  { files: ["guide/live.js", "demo/**/live.js"], rules: { "no-undef": "off", "no-redeclare": ["error", { builtinGlobals: false }] } },
  // drawing callbacks keep the shared (P, V) signature even when V is unused
  { files: ["demo/**/*.mjs"], rules: { "no-unused-vars": ["error", { args: "none" }] } },
];
