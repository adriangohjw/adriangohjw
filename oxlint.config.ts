import e18ePlugin from "@e18e/eslint-plugin";
import { configs as regexpConfigs } from "eslint-plugin-regexp";
import { defineConfig } from "ultracite/bun";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";
import landmines from "ultracite/oxlint/landmines";
import react from "ultracite/oxlint/react";

const E18E_SKIPPED = new Set([
  // Ultracite turns on a native rule for each of these.
  "prefer-array-at",
  "prefer-array-some",
  "prefer-date-now",
  "prefer-exponentiation-operator",
  "prefer-flatmap-over-map-flat",
  "prefer-includes",
  "prefer-nullish-coalescing",
  "prefer-object-has-own",
  "prefer-regex-test",
  "prefer-spread-syntax",
  // JS plugins get no type information.
  "no-indexof-equality",
  // Conflicts with unicorn/prefer-code-point.
  "prefer-string-fromcharcode",
]);

const e18eRules = Object.fromEntries(
  Object.keys(e18ePlugin.rules ?? {}).flatMap((name) =>
    E18E_SKIPPED.has(name) ? [] : [[`e18e/${name}`, "error"]],
  ),
);

const regexpRules = Object.fromEntries(
  Object.entries(regexpConfigs.recommended.rules).flatMap(([name, level]) =>
    name.startsWith("regexp/") && level !== "off" ? [[name, "error"]] : [],
  ),
);

export default defineConfig({
  extends: [core, antiSlop, react, selectJsPlugins(["react-doctor"])],
  // Bun reads these two from the root only, not from presets.
  env: core.env,
  settings: jsPluginSettings,
  jsPlugins: [
    { name: "e18e", specifier: "@e18e/eslint-plugin" },
    { name: "regexp", specifier: "eslint-plugin-regexp" },
    ...landmines.jsPlugins,
  ],
  options: {
    typeAware: true,
    denyWarnings: true,
    reportUnusedDisableDirectives: "error",
  },
  ignorePatterns: [...core.ignorePatterns, "public"],
  rules: {
    ...e18eRules,
    ...regexpRules,
    "max-depth": ["error", { max: 4 }],
    "no-console": "error",
    "no-implicit-coercion": "error",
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
    "typescript/prefer-optional-chain": "error",
  },
  overrides: [
    {
      // Its inline scripts run in the browser, and gtag() needs `arguments`.
      files: ["src/layouts/base.astro"],
      rules: {
        "func-style": "off",
        "no-implicit-globals": "off",
        "prefer-rest-params": "off",
        "react-doctor/no-impure-call-at-module-scope": "off",
        "react-doctor/no-unguarded-browser-global-at-module-scope": "off",
      },
    },
    {
      files: ["tests/**"],
      rules: {
        "landmines/no-fixed-sleep": "error",
        "landmines/no-flake-masking": "error",
        "landmines/no-unsignaled-poll": "error",
      },
    },
  ],
});
