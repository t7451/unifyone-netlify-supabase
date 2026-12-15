# UnifyOne: router

Multi-tenant SaaS with free public tools for gig workers, built by 1Commerce LLC.
React 19, TypeScript, Vite, Tailwind 4, Express, tRPC 11, Drizzle, Netlify,
Node 22+, pnpm 10.

This file only routes. Load what the task needs and nothing else.
Current state and open work: `AGENTS.md`.

## Rules that always apply

- Every query on tenant data filters by `tenantId`.
- `drizzle/schema.ts` is the schema's source of truth; change it first, then
  `pnpm db:push`. Schema and production data changes need the owner's approval.
- Webhook handlers verify signatures (Stripe, Shopify, n8n).
- Neon and Supabase are both in use on purpose. Do not remove Supabase code.
- pnpm only. The repository is public: no personal or business figures.

## Commands

| Purpose            | Command                                |
| ------------------ | -------------------------------------- |
| Dev server         | `pnpm dev`                             |
| Types, lint, tests | `pnpm check`, `pnpm lint`, `pnpm test` |
| Production build   | `pnpm build`, then `pnpm start`        |
| Public page checks | `pnpm seo:gates`                       |
| Database migration | `pnpm db:push`                         |

## Load by task

| Task                                  | Load                                 | Exclude                                          |
| ------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| Database, auth, billing, credits      | `context/references/persistence.md`  | `SUPABASE_REMOVAL.md` (superseded), public-tools |
| Where code lives, environment         | `context/references/architecture.md` | History docs                                     |
| Writing or reviewing code             | `context/references/conventions.md`  | History docs                                     |
| Public tools, analytics, API function | `context/references/public-tools.md` | Persistence                                      |

## Workflows

| Workflow      | Contract                                       |
| ------------- | ---------------------------------------------- |
| Ship a change | `context/workflows/ship-change/CONTEXT.md`     |
| New tax year  | `context/workflows/tax-year-update/CONTEXT.md` |

## Deeper docs, on demand

`docs/DATABASE_ARCHITECTURE.md`, `docs/OAUTH.md`, `docs/DEPLOY_NETLIFY.md`.
