import { defineConfig } from "vitest/config";

// One root config; DOM tests opt in with `// @vitest-environment happy-dom`.
export default defineConfig({
  test: {
    include: ["packages/*/tests/**/*.test.ts", "apps/*/tests/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
