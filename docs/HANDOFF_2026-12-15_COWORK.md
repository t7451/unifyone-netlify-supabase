# Handoff to Cowork — UnifyOne platform stabilization

**Date:** 2026-12-15 · **Branch:** `claude/practical-ride-a65auu` · **Owner:** Keith Skaggs (1Commerce LLC)
**Status:** Assessment complete. **No code or config has been changed.** Only this file was added.

---

## 1. Decision already made (do not relitigate)

- **Stay on Netlify.** The Cloudflare migration is **parked**, not cancelled. See §7 for the exact conditions to revisit.
- Goal now: **make the existing platform actually work** — tools, functions, backend, internal side, client accounts, database.
- Keith's operating rules (from his preferences): ICM repo structure, "boil the ocean" completeness (tests + docs, no dangling threads), Cathedral Principle (Foundation → Revenue → Systems → Scale — flag scale-before-revenue), and he has a "builder's trap" pattern: **do not propose new infrastructure before revenue work.** A zero-based audit kills projects with no revenue in ~90 days; flag audit-survival risk on any new infra.

## 2. What the product is right now (important — `CLAUDE.md` is stale)

`CLAUDE.md` describes a multi-tenant e-commerce SaaS. Recent commits (Aug–Dec 2026) say otherwise: AdSense review prep, Ahrefs audit fixes, affiliate placements (Printify, Toggl), gig-tax guides/tools, RoutePulse traffic tiles. `netlify.toml` itself calls the e-commerce slugs "pre-pivot".

- The **live revenue surface** appears to be free gig-worker tax tools + content + affiliate links + (pending) display ads, ~50K pageviews/mo per `docs/MONETIZATION.md`. Jan–Apr is the peak season.
- The multi-tenant SaaS (client accounts, billing, internal tooling) is a separate, larger body of work. **No evidence in the repo of paying tenants. Stripe was not queried.** Ask Keith.

## 3. Verified baseline (2026-12-15, fresh `pnpm install`)

| Check                                                                         | Result                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                                                                  | 0 errors                                                                                                                                                                                                                                                      |
| `pnpm lint`                                                                   | 0 errors, 15 warnings (all `react-refresh/only-export-components`)                                                                                                                                                                                            |
| `pnpm test`                                                                   | 1,284 passed, 7 skipped, 0 failed (127 files, ~22s)                                                                                                                                                                                                           |
| Prod `GET https://1commerce.online/api/health`                                | 200; db ok, stripe ok, **resend: unconfigured, redis: unconfigured**                                                                                                                                                                                          |
| May-audit §2 cross-tenant leak (dealflow/pixelforge/terpforge/knowledgeGraph) | **Fixed** for dealflow/pixelforge/terpforge (`authoritativeTenantId`); `knowledgeGraph` sends the tenant id as `x-cortex-user-id`, and the Graph Worker's enforcement is **unverified**; `masterControl.askKai` is owner-gated; `mcp.service` normalizes args |

## 4. Findings, in priority order

### P0 — CI is not running (no gate on `main`)

- GitHub Actions jobs are refused before they start (account-level lock; the reason is shown in each run's annotation). Confirmed 2026-12-14.
- The newest successful `ci` run is from 2026-06-04, so `pnpm check`, `lint` and `test` have not gated `main` since.
- Owner action: clear the lock in GitHub billing settings, then re-run the checks on `main`. Until then, run the gates locally before every merge.

### P0 — Production config gaps (affects client accounts)

- **Order matters for email.** Verify the `1commerce.online` sending domain in Resend **before** setting `RESEND_API_KEY`. All mail is sent from `hello@1commerce.online`, and once a key exists sign-in requires a verified email (`server/_core/customAuth.ts`), so a key without a verified domain can lock new signups out.

- The health function reports `RESEND_API_KEY` unset. If the server function lacks it too: signups are auto-marked verified with no email (`server/_core/index.ts:74-78`), team invites silently skip email (`server/routers/team/team.service.ts:~118`), password reset / verification / blueprint emails / deploy notifier can't send.
- `UPSTASH_REDIS_REST_URL/TOKEN` also reported unset by the health function; if so for the server too, rate limiting is not distributed. (Startup hard-fail lives in the Express entry `server/_core/index.ts:127`, not the Netlify function, so prod boots anyway.)
- Caveat: Netlify env was **not** inspected (no access). Confirm via Netlify UI/connector before acting. Health function and server function could theoretically have different env scopes.
- `TODO.md` states the `plans` table must be seeded with real Stripe price IDs (`pnpm seed:plans`) before anyone can subscribe — **unverified whether done in prod.**

### P1 — Features that look finished but aren't (May audit, partly re-verified)

- `social.publish` posts natively only to Bluesky and Mastodon (`server/lib/providers/`); other platforms have no native backend. Label or hide those only, not publishing as a whole. `social.connectAccount`/OAuth: `socialAccountStore.ts:130` now sets `isConnected: true` somewhere — **re-verify the real connect flow before deciding wire vs hide.**
- `client/src/pages/AuthorizationHub.tsx` — UI shell, "Simulate Connect" button, state lost on refresh.
- `client/src/pages/MasterControl.tsx` Kai chat tab — local mock (rest of the page is real).
- `webhook_events` pending rows have no consumer; `developer.retryWebhook` just re-marks pending. (`server/db/webhooks.ts`, `server/n8nWebhook.ts`)
- Automation trigger selector advertises 15 events; only a subset has producers (`order.created`, `payment.succeeded`, `social.post.published`, lead events seen). **Not re-counted** against all 15.
- Clipper: user `createJob` and the worker default to `basic` (the real pipeline); only the admin `testJob` defaults to `stub`. Not a user-facing stub.
- n8n receiver stub text no longer matched by grep — probably fixed; verify.
- ~~`registerBillingFetchRoutes` stub~~ **Resolved:** a real handler exists in `server/creditBilling/routes.ts`, re-exported by `server/billing.ts`.

### P2 — Documentation / structure

- `CLAUDE.md` is 171 lines (ICM router limit: ≤80) and describes the wrong product.
- 1,876 lines across `TODO.md` (205), `todo.md` (793), `TODO_COMPREHENSIVE.md` (605), `POST_LAUNCH_ROADMAP.md` (102) + `PLAN.md`, many items proven stale by the audit (§5 of `AUDIT_FINDINGS_2026-05-07.md`).
- `package.json` `db:push` = `drizzle-kit generate:pg && drizzle-kit up:pg`. With the installed drizzle-kit 0.18, `up:pg` upgrades migration snapshots and does **not** apply migrations, and there is no `migrate` command (`CLAUDE.md` is wrong too). Decide how migrations reach the database before changing the script.

### P3 — Not yet assessed

- Neon schema (~77 tables): unused tables, missing `tenantId`, missing indexes, migration hygiene (22+ drizzle files plus `infra/neon/*.sql`).
- Neon + Supabase split (CLAUDE.md: Supabase is **kept on purpose** for credit metering/Stripe objects — do not sweep it).
- Duplicate Stripe webhook paths (`/api/billing/webhook` vs `netlify/functions/stripe-webhook-background.mts`) — credit top-up still synchronous in `server/billing.ts`.
- 20 Netlify functions (8 scheduled, incl. `*/2` RoutePulse ingest and `*/5` social scheduler), 62 router entries, `netlify/edge-functions/rate-limit.ts` (audit said no-op; directory now absent — confirm).
- `apps/` sprawl: `apps/unifyone` (Astro + Clerk + Neon, has a cutover runbook), `apps/marketing` (Next 15, Vercel workflow + root `vercel.json`), `apps/spire-admin` (Netlify, 9 functions). **Which are live is unknown.** Root `customAuth.ts` imports `@clerk/backend` — reconcile with CLAUDE.md's "custom JWT is primary".

## 5. Recommended work order

0. **Restore CI** (owner action, see P0).
1. **Accounts work end to end.** _(Keith supplies keys; Claude does not set Netlify env without approval.)_ Resend domain verification **first**, then the key; Upstash; confirm `seed:plans`. Then run an end-to-end checklist on a Netlify deploy preview: signup → verify email → reset password → invite teammate → Stripe checkout (only on a preview confirmed to use a test `STRIPE_SECRET_KEY` and test price IDs, never the live key) → webhook → subscription state. Use `OPS_CHECKLIST.md` §3–6 as the base; `pnpm smoke:public` and `pnpm health:probe` exist.
2. **Stop shipping stubs.** For each P1 item: wire it or hide it behind a flag/remove from nav. Default to hide (fast, honest). Add a test per change. Remove advertised-but-dead options from the Developer Hub / automation selector.
3. **Foundation docs (ICM).** Rebuild root `CLAUDE.md` as a ≤80-line router; move detail into `context/references/*.md` (≤200 lines each) and `context/workflows/<name>/CONTEXT.md` (Input→Process→Output→Completion) with load/exclusion tables. Collapse the four TODO files into one dated backlog; mark stale items. Fix `db:push` vs docs. Record the true product description (§2).
4. **Database audit** (read-only first): table/usage inventory, tenant-scoping check, index review, migration reconciliation. Produce a report before any schema change.
5. **Tools/functions pass:** dedupe Stripe webhooks, delete dead code, settle `apps/*` fate with Keith.

## 6. Guardrails

- **pnpm only.** Gate before any commit: `pnpm check && pnpm lint && pnpm test`. Pre-commit runs lint-staged (max 20 warnings; currently 15).
- Every tenant-data query filters by `tenantId` from the JWT, never client input. Webhooks must verify signatures.
- Drizzle `schema.ts` is source of truth; no schema/prod-DB changes without Keith's explicit OK.
- **Do not touch** production env vars, Stripe live objects, Netlify/Cloudflare/Supabase/Neon settings, or DNS without explicit approval. If Cloudflare is ever needed, confirm which account to use with Keith first.
- Don't sweep Supabase code/env vars (`SUPABASE_REMOVAL.md` is superseded). Don't merge Neon/Supabase, rewrite Express, or consolidate the Astro/Next/Vite apps as side effects of other work — each is its own decision.
- Don't skip/quarantine tests to get green. Commit trailers and PR footer per the session attribution rules.
- Tax season (Jan–Apr 15): avoid risky deploys to public routes, redirects, headers/CSP or sitemap. Run `pnpm seo:gates` before merging anything touching public pages.

## 7. Cloudflare migration — parked

**Revisit only if** (a) Netlify cost/limits are demonstrably hurting, or (b) a capability is blocked that Cloudflare uniquely unlocks (R2 egress for clipper/media, Queues), **and** it's after Apr 15 2026-27 tax season, **and** Keith has said which stacks are live.

What's known, to save re-research:

- Portable: `netlify/functions/server.ts` already uses tRPC `fetchRequestHandler` (Web `Request`/`Response`); Neon via `neon-http`; Supabase via HTTP client.
- Netlify-coupled: 20 functions (8 cron), Netlify Blobs (`server/storage.ts`, `server/lib/blobKv.ts`, `/blobs/*`, URLs stored in DB), `/.netlify/images` CDN, `@netlify/plugin-csp-nonce`, ~15 redirects + big header/CSP block in `netlify.toml`, `deploy-notifier`, `apps/spire-admin` functions, `[skip netlify]` commit convention.
- **Unverified:** whether the 91k-line server bundles for Workers. Phase 0 spike = `wrangler` dry-run bundle + blocker list + runbook at `context/workflows/cloudflare-migration/CONTEXT.md`, with a kill criterion. Build any adapters (storage, cron, headers) as **portable packages** so Keith's other Cloudflare projects (Clearview, Hazen, atlases — 23 Workers, 10 R2 buckets already) can reuse them; that is the audit-survival argument.

## 8. Open questions for Keith

1. Which of `apps/unifyone`, `apps/marketing`, `apps/spire-admin` are live in production?
2. Paying tenants today? Roughly how many / MRR? (Determines how careful DB and billing work must be.)
3. What drove the Cloudflare idea — cost, limits, or capability?
4. Is `seed:plans` done in prod? Is AdSense/Ezoic approved yet?

## 9. Environment notes

- Node 22.23, pnpm 10.27. Dependencies installed in the session container only (not committed). Logs from this session's runs are in the session scratchpad and are not durable.
- Prior-art docs worth reading first: `AUDIT_FINDINGS_2026-05-07.md`, `docs/MONETIZATION.md`, `docs/DATABASE_ARCHITECTURE.md`, `OPS_CHECKLIST.md`, `docs/test-suite-repair-2026-10-23.md`, `docs/runbooks/unifyone-cutover.md`.
