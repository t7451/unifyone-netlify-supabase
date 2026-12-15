/**
 * Netlify Functions — UnifyOne API server (source)
 *
 * This file is NOT deployed directly. scripts/bundle-api.mjs compiles it into
 * netlify/functions/_generated/api.mjs, which netlify/functions/server.mjs
 * re-exports. Shipping one bundled file instead of thousands of node_modules
 * files is what keeps cold starts short.
 *
 * Uses tRPC fetchRequestHandler (no Express adapter, no serverless-http,
 * no path-to-regexp dependency) to eliminate the "pathRegexp is not a
 * function" crash on Netlify Functions with tRPC v11.
 *
 * Non-tRPC routes (Stripe, PayPal, Square, billing webhooks, OAuth) are
 * handled by a lightweight inline router BEFORE tRPC so raw-body parsing
 * is preserved for webhook signature verification.
 *
 * NOTE: /api/health is handled exclusively by netlify/functions/health.mts,
 * which runs real dependency probes (DB / Stripe / Resend / Redis). The
 * former inline stub that lived here was removed — it returned a static
 * "ok" without pinging any dependency, masking real outages.
 */
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import "../../server/_core/sentry";
import {
  handleTomtomTile,
  isTomtomTilePath,
} from "../functions/_lib/tomtomTile.js";

// ── Cold-start env sanity check (non-fatal — logs loudly, never crashes) ───
const REQUIRED_VARS = [
  "JWT_SECRET",
  "DATABASE_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
] as const;
const missing = REQUIRED_VARS.filter(v => !process.env[v]);
if (missing.length > 0) {
  console.error(
    `[UnifyOne] WARNING: missing required env vars at cold start: ${missing.join(", ")}. ` +
      "Requests that depend on these will fail at runtime."
  );
}

// ── Lazy singletons — avoid re-importing on every warm invocation ───────────
let _routerModule: any = null;
let _nonTrpcHandler: ((req: Request) => Promise<Response | null>) | null = null;

async function getRouter() {
  if (_routerModule) return _routerModule;
  const [{ appRouter }, { createFetchContext }] = await Promise.all([
    import("../../server/routers"),
    import("../../server/_core/fetchContext"),
  ]);
  _routerModule = { appRouter, createFetchContext };
  return _routerModule;
}

async function getNonTrpcHandler() {
  if (_nonTrpcHandler) return _nonTrpcHandler;
  const { buildNonTrpcHandler } = await import(
    "../../server/_core/nonTrpcRoutes"
  );
  _nonTrpcHandler = await buildNonTrpcHandler();
  return _nonTrpcHandler;
}

// ── Main handler ─────────────────────────────────────────────────────────────

export default async (req: Request): Promise<Response> => {
  // RoutePulse traffic tiles. Netlify sends /api/tomtom-traffic-tile/* to this
  // /api/* catch-all instead of the dedicated function, so serve it here
  // rather than letting tRPC answer 404.
  if (isTomtomTilePath(new URL(req.url).pathname)) {
    return handleTomtomTile(req);
  }

  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, stripe-signature",
      },
    });
  }

  try {
    // Non-tRPC routes first (webhooks need raw body before any JSON parsing)
    const nonTrpc = await getNonTrpcHandler();
    const nonTrpcResponse = await nonTrpc(req.clone());
    if (nonTrpcResponse) return nonTrpcResponse;

    // tRPC — handles /api/trpc/*
    const { appRouter, createFetchContext } = await getRouter();
    return fetchRequestHandler({
      endpoint: "/api/trpc",
      req,
      router: appRouter,
      createContext: createFetchContext,
      onError: ({ error, path }) => {
        console.error(`[tRPC] ${path ?? "unknown"}: ${error.message}`);
      },
    });
  } catch (err: any) {
    console.error("[server] Unhandled error:", err?.message ?? err);
    try {
      const { Sentry } = await import("../../server/_core/sentry");
      Sentry.captureException(err);
    } catch {
      // Sentry may not be configured
    }
    return Response.json(
      {
        error: "Internal server error",
        message: err?.message ?? "Unknown error",
      },
      { status: 500 }
    );
  }
};

export const config = {
  path: "/api/*",
};
