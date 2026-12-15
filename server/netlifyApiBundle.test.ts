/**
 * The /api/* function ships as one esbuild bundle (see scripts/bundle-api.mjs).
 * These guard the pieces that only break in the deployed package.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Netlify API bundle", () => {
  it("builds the bundle as part of the deploy build", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts.build).toContain("pnpm build:api");
    expect(pkg.scripts["build:api"]).toBe("node scripts/bundle-api.mjs");
  });

  it("serves /api/* from the generated file", () => {
    const entry = read("netlify/functions/server.mjs");
    expect(entry).toContain('from "./_generated/api.mjs"');
    expect(entry).toContain('path: "/api/*"');
    expect(read("scripts/bundle-api.mjs")).toContain(
      "netlify/functions/_generated/api.mjs"
    );
  });

  it("keeps runtime-read assets where the bundle looks for them", () => {
    expect(existsSync("server/assets/cathedral-blueprint.pdf")).toBe(true);
    expect(read("netlify.toml")).toContain('"server/**"');
    expect(read("server/_core/blueprintEmail.ts")).not.toContain(
      "import.meta.url"
    );
  });
});
