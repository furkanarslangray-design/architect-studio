import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const pkg = (name: string) => fileURLToPath(new URL(`./packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@architect-studio/core": pkg("core"),
      "@architect-studio/cloud": pkg("cloud"),
      "@architect-studio/billing": pkg("billing"),
      "@architect-studio/db/schema": fileURLToPath(
        new URL("./packages/db/src/schema.ts", import.meta.url),
      ),
      "@architect-studio/db": pkg("db"),
      "@architect-studio/generators": pkg("generators"),
      "@architect-studio/mcp": pkg("mcp"),
      "@architect-studio/packager": pkg("packager"),
      "@architect-studio/validators": pkg("validators"),
      "@architect-studio/test-utils": pkg("test-utils"),
      "@architect-studio/reverse": pkg("reverse"),
      "@architect-studio/sandbox/types": fileURLToPath(new URL("./packages/sandbox/src/types.ts", import.meta.url)),
      "@architect-studio/sandbox": pkg("sandbox"),
    },
  },
  test: {
    include: ["packages/**/tests/**/*.test.ts"],
    environment: "node",
  },
});
