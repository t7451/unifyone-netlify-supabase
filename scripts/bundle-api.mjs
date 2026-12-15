/**
 * Bundle the /api/* Netlify function into a single file.
 *
 * Netlify packages TypeScript functions that use the Request/Response API by
 * copying every traced node_modules file (about 6,700 for this one). Reading
 * them all made cold starts take around 8 seconds in production. One bundled
 * file loads in a fraction of the time.
 */
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

await build({
  absWorkingDir: root,
  entryPoints: ["netlify/api/handler.ts"],
  outfile: "netlify/functions/_generated/api.mjs",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  minify: true,
  keepNames: true,
  logLevel: "warning",
  // CommonJS dependencies expect these, and ESM does not define them.
  banner: {
    js: [
      'import { createRequire as __createRequire } from "node:module";',
      'import { fileURLToPath as __toPath } from "node:url";',
      'import { dirname as __toDir } from "node:path";',
      "const require = __createRequire(import.meta.url);",
      // Globals, not consts: some bundled modules declare these themselves.
      "globalThis.__filename = __toPath(import.meta.url);",
      "globalThis.__dirname = __toDir(globalThis.__filename);",
    ].join("\n"),
  },
});
