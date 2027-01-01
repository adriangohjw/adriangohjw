export default {
  // The browser tests only see dist/, which is built before the code is mutated, so they cannot catch a mutant.
  commandRunner: {
    command:
      "bun test --bail --path-ignore-patterns 'tests/{navbar,search}.test.ts'",
  },
  ignorePatterns: [".astro", ".claude"],
  // Everything else runs at build time or in the browser, where the tests only see the built site.
  mutate: [
    "functions/**/*.ts",
    "src/lib/**/*.ts",
    "!src/lib/{pagefind,posts,use-search}.ts",
  ],
  reporters: ["clear-text", "progress", "html"],
  testRunner: "command",
  thresholds: { break: 90, high: 95, low: 90 },
};
