import e18e from "@e18e/eslint-plugin";
import landmines from "@interfere/landmines";
import { rules as regexpRules } from "eslint-plugin-regexp";
import reactDoctor from "oxlint-plugin-react-doctor";
import { defineConfig } from "ultracite/bun";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";
import react from "ultracite/oxlint/react";

import { BUN_RULES } from "./oxlint.bun-rules";

const PRESETS = [core, react, jsPlugins, antiSlop];

// Ultracite's presets already list every usable github and sonarjs rule.
const PLUGINS = {
  e18e,
  landmines,
  "react-doctor": reactDoctor,
  regexp: { rules: regexpRules },
};

// Everything is on unless it is listed here.
const OFF = [
  // Bans part of the language, or how Astro, Preact or Bun work.
  "import/no-named-export",
  "import/no-nodejs-modules",
  "import/no-relative-parent-imports",
  "no-ternary",
  "no-undefined",
  "node/no-top-level-await",
  "oxc/no-async-await",
  "oxc/no-optional-chaining",
  "oxc/no-rest-spread-properties",
  "react-doctor/preact-no-react-hooks-import",
  "react-doctor/react-in-jsx-scope",
  "react/react-in-jsx-scope",

  // Contradicts a rule that is on.
  "bun:test/prefer-to-be-falsy",
  "bun:test/prefer-to-be-truthy",
  "e18e/prefer-string-fromcharcode",
  "github/no-dataset",
  "import/exports-last",
  "import/group-exports",
  "import/prefer-default-export",
  "init-declarations",
  "landmines/no-explicit-return-types",
  "typescript/consistent-indexed-object-style",
  "unicorn/no-immediate-mutation",
  "unicorn/prefer-reflect-apply",

  // Fights bun fmt, or repeats what it does.
  "bun/format",
  "sonarjs/arrow-function-convention",
  "sort-imports",
  "unicorn/no-nested-ternary",
  "unicorn/number-literal-case",

  // Repeats a native rule.
  "no-negated-condition",
  "react-doctor/no-autofocus",
  "react-doctor/no-danger",
  "sonarjs/assertions-in-tests",

  // Wrong here: it misreads Astro files, aliases or Bun, or needs types a JS plugin does not get.
  "e18e/no-indexof-equality",
  "github/no-implicit-buggy-globals",
  "import/unambiguous",
  "sonarjs/no-implicit-dependencies",
  "no-undef",
  "sonarjs/no-empty-test-file",
  "sonarjs/no-reference-error",
  "sonarjs/unused-import",

  // Needs a policy this site does not have.
  "github/prefer-observers",
  "github/unescaped-html-literal",
  "landmines/colocated-tests",
  "landmines/max-exports-per-module",
  "landmines/package-scripts",
  "landmines/test-dir-only-cross-functional",
  "landmines/test-file-names",
  "sonarjs/file-header",
  "sonarjs/function-name",

  // Makes this code worse.
  "bun:test/no-conditional-in-test",
  "bun:test/prefer-expect-assertions",
  "bun:test/require-test-timeout",
  "bun:test/require-top-level-describe",
  "github/a11y-no-title-attribute",
  "landmines/no-comments",
  "no-magic-numbers",
  "regexp/require-unicode-sets-regexp",
  "sort-keys",
  "typescript/prefer-readonly-parameter-types",
];

const turnOn = (names: readonly string[]): Record<string, "error"> =>
  Object.fromEntries(names.map((name) => [name, "error" as const]));

const presetRulesLeftOff = PRESETS.flatMap(({ rules }) =>
  Object.entries(rules).flatMap(([name, level]) =>
    // Bun has no jsdoc rules.
    level === "off" && !name.startsWith("jsdoc/") ? [name] : [],
  ),
);

const pluginRulesNotInPresets = Object.entries(PLUGINS).flatMap(
  ([prefix, { rules }]) =>
    Object.keys(rules ?? {}).flatMap((rule) => {
      const name = `${prefix}/${rule}`;

      return PRESETS.some((preset) => name in preset.rules) ? [] : [name];
    }),
);

const ASSERTIONS = { assertFunctionNames: ["assert", "expect", "waitFor"] };

export default defineConfig({
  extends: PRESETS,
  // Bun reads these two from the root only, not from presets.
  env: core.env,
  settings: jsPluginSettings,
  jsPlugins: [
    { name: "e18e", specifier: "@e18e/eslint-plugin" },
    { name: "landmines", specifier: "@interfere/landmines" },
    { name: "regexp", specifier: "eslint-plugin-regexp" },
  ],
  categories: { nursery: "error" },
  options: {
    typeAware: true,
    denyWarnings: true,
    reportUnusedDisableDirectives: "error",
  },
  ignorePatterns: [...core.ignorePatterns, "public"],
  rules: {
    ...turnOn([
      ...presetRulesLeftOff,
      ...pluginRulesNotInPresets,
      ...BUN_RULES,
    ]),

    "bun/consistent-directive-prefix": ["error", { prefix: "oxlint" }],
    "bun/no-restricted-text": "off",
    "bun:test/consistent-test-it": [
      "error",
      { fn: "test", withinDescribe: "test" },
    ],
    "bun:test/expect-expect": ["error", ASSERTIONS],
    "bun:test/max-expects": ["error", { max: 10 }],
    "bun:test/prefer-ending-with-an-expect": ["error", ASSERTIONS],
    "id-length": ["error", { exceptions: ["a", "b"], properties: "never" }],
    "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
    "max-depth": ["error", { max: 4 }],
    "max-statements": ["error", { max: 15 }],
    "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
    "no-void": ["error", { allowAsStatement: true }],
    "one-var": ["error", "never"],
    "react/function-component-definition": [
      "error",
      {
        namedComponents: "arrow-function",
        unnamedComponents: "arrow-function",
      },
    ],
    "react/jsx-filename-extension": ["error", { extensions: [".tsx"] }],
    "react/jsx-max-depth": ["error", { max: 4 }],
    "react-perf/jsx-no-new-function-as-prop": [
      "error",
      { nativeAllowList: ["onClick"] },
    ],
    "react-perf/jsx-no-new-object-as-prop": [
      "error",
      { nativeAllowList: ["dangerouslySetInnerHTML", "style"] },
    ],
    "react/no-multi-comp": ["error", { ignoreStateless: true }],
    "typescript/consistent-type-imports": [
      "error",
      { fixStyle: "separate-type-imports", prefer: "type-imports" },
    ],
    "typescript/no-misused-promises": [
      "error",
      { checksVoidReturn: { attributes: true } },
    ],
    "typescript/no-unnecessary-condition": [
      "error",
      { allowConstantLoopConditions: true },
    ],
    "typescript/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
    "unicorn/max-nested-calls": ["error", { max: 4 }],

    ...Object.fromEntries(OFF.map((name) => [name, "off"])),
  },
  overrides: [
    {
      // Its inline scripts run in the browser, and gtag() needs `arguments`.
      files: ["src/layouts/base.astro"],
      rules: {
        "bun/no-side-effects-on-import": "off",
        "func-style": "off",
        "no-implicit-globals": "off",
        "prefer-rest-params": "off",
        "react-doctor/no-impure-call-at-module-scope": "off",
        "react-doctor/no-unguarded-browser-global-at-module-scope": "off",
        "sonarjs/arguments-usage": "off",
        "sonarjs/declarations-in-global-scope": "off",
        "typescript/explicit-function-return-type": "off",
      },
    },
    {
      // These tools load a default export.
      files: ["*.config.{mjs,ts}"],
      rules: {
        "import/no-anonymous-default-export": "off",
        "import/no-default-export": "off",
        "import/max-dependencies": "off",
      },
    },
    {
      // Cloudflare sets this filename.
      files: ["functions/_middleware.ts"],
      rules: { "github/filenames-match-regex": "off" },
    },
    {
      // Tests start a server on import, and read the built site from disk.
      files: ["tests/**"],
      rules: {
        "bun/no-env-at-module-scope": "off",
        "bun/no-side-effects-on-import": "off",
        "bun/prefer-url-for-sibling-files": "off",
        "node/no-process-env": "off",
        "node/no-sync": "off",
      },
    },
  ],
});
