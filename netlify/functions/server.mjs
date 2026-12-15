// The /api/* function. Its code lives in netlify/api/handler.ts and is bundled
// into ./_generated/api.mjs by `pnpm build:api` (part of `pnpm build`).
export { default } from "./_generated/api.mjs";

export const config = {
  path: "/api/*",
};
