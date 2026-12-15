import { defineConfig } from "vitest/config";
import path from "path";

const templateRoot = path.resolve(import.meta.dirname);

export default defineConfig({
  root: templateRoot,
  resolve: {
    alias: {
      "@": path.resolve(templateRoot, "client", "src"),
      "@shared": path.resolve(templateRoot, "shared"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
    },
  },
  test: {
    environment: "node",
    include: [
      "server/**/*.test.ts",
      "server/**/*.spec.ts",
      "client/src/lib/staticHeadDedupe.test.ts",
      "client/src/lib/sseRetry.test.ts",
      "client/src/lib/estimatorForm.test.ts",
      "client/src/lib/ga.test.ts",
      "client/src/lib/metaPixelInit.test.ts",
    ],
  },
});
