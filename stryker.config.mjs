const BROWSER_TESTS_OF_BUILT_SITE = "tests/{navbar,search}.test.ts";

const NEEDS_ASTRO_OR_BROWSER = ["src/lib/{pagefind,posts,use-search}.ts"];

export default {
  commandRunner: {
    command: `bun test --bail --path-ignore-patterns '${BROWSER_TESTS_OF_BUILT_SITE}'`,
  },
  ignorePatterns: [".astro", ".claude"],
  mutate: [
    "functions/**/*.ts",
    "src/lib/**/*.ts",
    ...NEEDS_ASTRO_OR_BROWSER.map((file) => `!${file}`),
  ],
  reporters: ["clear-text", "progress", "html"],
  testRunner: "command",
  thresholds: { break: 90, high: 95, low: 90 },
};
