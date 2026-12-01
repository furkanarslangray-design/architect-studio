import { defineConfig } from "drizzle-kit";

/**
 * `drizzle-kit generate` writes the committed SQL migration set; nothing here
 * touches a database at build time. The placeholder URL exists only so the
 * `generate` command never demands credentials it does not use.
 *
 * Paths are relative to the workspace root because drizzle-kit resolves them
 * against `process.cwd()`, not against this file; `pnpm db:generate` runs from
 * the root.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./packages/db/src/schema.ts",
  out: "./packages/db/drizzle",
  strict: true,
  verbose: true,
  dbCredentials: {
    url: process.env.DATABASE_URL?.trim() || "postgres://postgres:postgres@127.0.0.1:5432/architect",
  },
});
