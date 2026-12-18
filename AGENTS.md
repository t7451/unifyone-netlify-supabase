# Agent handoff: UnifyOne

Written 2026-12-14 (Pacific). Facts below were checked that day unless marked
otherwise. Recheck anything that may have changed.

## Start here

1. Read `CLAUDE.md`. It routes to the detail docs; load only what the task needs.
2. Run `git fetch` first. Other agents push to this repo. Rebase on conflicts,
   never force-push.
3. Priority order is Foundation, then Revenue, then Systems, then Scale. Say so
   if a task is scale work ahead of revenue.

## Rules

- This repo is public. No personal emails, billing or revenue figures, secrets,
  or exploit details.
- Ask the owner before changing: schema or production data, production env vars,
  Stripe live objects, DNS, hosting settings, legal or privacy wording.
- Gate: `pnpm check && pnpm lint && pnpm test && pnpm build`, plus
  `pnpm seo:gates` for public pages. Lint baseline: 0 errors, 15 warnings.
- `main` expects a `test` status check that is not running, so run the gate
  yourself before pushing.
- A push to `main` deploys to Netlify (project `unify0ne`). `[skip netlify]` on
  the **last** commit of a push skips the whole deploy. Use it for docs only.
- Neon and Supabase are both used on purpose. Keep the Supabase code.
- Tax season is January to April 15: avoid risky changes to public routes,
  redirects, headers and the sitemap.
- Resource pages carry a Chime "Sponsored mention"
  (`client/src/content/geo/chimePlacement.ts`). Keep its copy and placement.

## What shipped on 2026-12-14

Live at commit `5fd0827`.

- Quarterly tax estimator rebuilt for drivers
  (`/tools/quarterly-tax-estimator`, math in `shared/quarterlyEstimate.ts`).
- Google Analytics loads after analytics consent, on the production host only.
- Completed estimates are counted in Netlify Blobs (tool and day, no amounts).
- API function is bundled with esbuild to shorten cold starts.
- Removed or hid features that looked finished but did nothing (social publish
  labels, credit redemption, notification triggers, webhook retry), and scoped
  notification trigger deletion to the tenant.

Checked on the live site: all 221 sitemap URLs returned 200; a test estimate gave
the hand-worked result; save, reload and delete worked; the counter returned
`recorded: true`; GA4 accepted events.

## Open work, in order

### Foundation

**1. The live site cannot send email.** `/api/health` reports Resend
`unconfigured`, meaning `RESEND_API_KEY` is missing in production.
`1commerce.online`, the sender used in code, is not a domain in the connected
Resend account. So verification, password reset, lead, drip and invite emails do
not send, and new sign-ups are marked verified automatically.

Needs the owner. Order matters:

1. Done 2026-12-16: `1commerce.online` is verified in Resend (ownership claim,
   DKIM TXT, `send` and `rsend` CNAMEs in Cloudflare; the old `send` MX and SPF
   TXT were removed because they conflicted with the `send` CNAME).
2. Done 2026-12-16: the owner added `RESEND_API_KEY` in Netlify. It only takes
   effect on the next deploy; `/api/health` showing resend `ok` is the check.
   It also turns on the sign-in block for accounts marked unverified
   (`server/_core/customAuth.ts`), so confirm a fresh sign-up gets its email
   right away. Secrets are pasted by the owner, not by an agent.
3. Done 2026-12-16: Microsoft 365 handles mail for the domain (MX); the
   mailbox is a GoDaddy-resold Microsoft 365 account, and its aliases can be
   managed in either the GoDaddy Email & Office page or the Microsoft 365 admin
   center. The root SPF reads `v=spf1 include:spf.protection.outlook.com
include:secureserver.net -all`. Microsoft DKIM keys were created for the domain,
   the two CNAMEs (`selector1` and `selector2` under `_domainkey`, DNS only in
   Cloudflare) resolve, and DKIM signing was switched on in the Microsoft
   Defender portal. Microsoft says the status can take several minutes to sync,
   so recheck it shows "Signing DKIM signatures" before relying on it. DMARC is
   `p=quarantine` at 100% with strict alignment. Mailchimp and Shopify senders
   also use the domain; keep the SPF under 10 DNS lookups if you add anything.
4. Done 2026-12-16: the app sends everything from `hello@`, and that address did
   not exist as a mailbox or alias, so replies bounced. It is now an alias on
   the owner's mailbox. Deploy alerts default to a different address
   (`server/adminOps.ts`) that is also not an alias; set `DEPLOY_ALERT_EMAIL` in
   Netlify, or add that alias, before counting on those alerts.

The drip backlog risk is fixed in code (2026-12-15): a subscriber gets at most
one drip per run, only inside a 72-hour window after it was due, at least 12
hours apart, and a run sends at most 50. The welcome email sent at sign-up now
marks drip 1 as done, so it is no longer sent a second time. Receiving email is
not built: nothing in the app reads inbound mail. Replies to `hello@` now reach
the owner's Microsoft 365 mailbox through the alias, so no Resend receiving
setup is needed.

**2. Tracking and consent (fixed 2026-12-15, verify).** On the live site, with
analytics allowed, GTM and Searchable Analytics did not load and `window.sa` was
undefined: the inline loader in `client/index.html` is blocked by the
Content-Security-Policy nonce, so they were never running. The Meta Pixel is not
configured in production. All of them, plus the Meta server relay
(`usePixelPageView`), now wait for analytics consent, so they cannot start
without it if the CSP or the pixel ID changes. If you want Searchable Analytics
or GTM to actually run, move the loader into a script module and keep it behind
`hasAnalyticsConsent()`. Not touched: `client/src/lib/impactCapture.ts`
(affiliate click capture).

**3. Recheck errors and speed after 2026-12-18.** In the week before the deploy
the `server` function had many 499s (mostly map tiles under
`/api/tomtom-traffic-tile/` giving up at about 8 seconds, also `auth.me`) and
404s (mostly `/api/events`). After the deploy one tile loaded in under 1 second
and the slowest of a small sample of API requests was about 1.5 seconds. That is
too few to call it fixed.

**4. Dependencies.** `pnpm audit --prod` on 2026-12-14: 7 critical, 96 high.
`astro` comes from `apps/unifyone` and `next` from `apps/marketing`;
`netlify.toml` does not mention either app. Confirm they are not deployed
elsewhere, then upgrade or remove them. Then upgrade the rest, mainly what comes
through `@modelcontextprotocol/sdk`. One change per pull request, full gate each.

**5. Terms of Service (fixed 2026-12-16).** Section 5 of
`client/src/pages/TermsOfService.tsx` now matches the product: credits come
from referral signups (500) and paid conversions (2000), cannot be redeemed or
paid out, and sharing on social media earns nothing. Share rewards are off on
purpose: `referral.awardSocialShare` throws `PRECONDITION_FAILED`, and
`Referrals.tsx` no longer calls it or lists share rates; it fired whenever a
share window was opened, so it was unverifiable. If redemption or share rewards
are ever built, make them verifiable first and update the Terms before launch.

**6. Shared rate limiting is on (2026-12-16).** Upstash credentials are set and
`/api/health` reports Redis `ok`, so limits are shared across function
instances. Netlify env changes only reach functions on a new deploy.

**6a. Netlify function env is near the 4 KB Lambda cap.** Every variable with
Functions scope counts (name plus value); over 4 KB the deploy fails at function
upload ("environment variables exceed the 4KB limit") even though the build
passes. On 2026-12-16 eight variables the server never reads were moved to
Builds-only scope to make room: `VITE_SUPABASE_DATABASE_URL`,
`SUPABASE_DATABASE_URL`, `VITE_ANALYTICS_ENDPOINT`, `VITE_ANALYTICS_WEBSITE_ID`,
`VITE_ROUTEPULSE_CAM_PROXY`, `GITHUB_OWNER`, `PNPM_FLAGS`,
`COREPACK_ENABLE_STRICT`. Before adding a function-scoped variable, check it
fits; if you add server code that reads one of those eight, give it Functions
scope again and trim something else. Ask the owner before changing env scopes.

### Revenue

**7. Judge the estimator on 2027-01-31.** Bar: 50 completed estimates. Below it,
stop rebuilding tools. The owner is posting it to drivers. The count is at
`toolUsage.counts` (admin sign-in). Subtract 2 test runs made on 2026-12-15 UTC.

**8. New tax year.** In January follow
`context/workflows/tax-year-update/CONTEXT.md`.

### Systems

**9. Social accounts** can only be connected by the platform admin, so other
tenants cannot publish.

**10. Stale branches and PRs (cleaned 2026-12-16).** Closed PRs #470, #457 and
#459. Deleted `claude/practical-ride-a65auu`, `claude/handoff-step2-stubs` and
`claude/tax-estimator-rebuild`. Kept on purpose, ask the owner first:
`backup/codex-2026-10-31` (one unique file, a 793-line `TODO.md` backup) and
`feat/chime-emergency-fund-placement` (sponsored Chime mention; keep that
rule). The Dependabot pip branch may still exist; Dependabot removes it. The
pnpm 10.34.5 patch bump from #457 was not applied; redo it through the gate.

## Not checked

- Behavior of the other tools. Their pages load; only the set-aside and
  self-employment tax calculators were also exercised.
- Sign-up, checkout and Stripe webhooks end to end.
- Search Console data (the Ahrefs plan in this session refused it).
- The tax math has not been reviewed by a tax professional.
- Whether production database tables match `drizzle/schema.ts`.

## Workspace operations branch (2026-12-17)

- The shared tool finder uses the active product's navigation. Workspace
  labels use the tenant ID from the current session.
- Commerce, Sync Monitor, Developer Hub and Master Control distinguish
  failed reads from completed checks. Sync Monitor refreshes all sections,
  and owner metrics, audit entries and past-due workspaces come from the
  owner snapshot.
- Keep the developer reference aligned with the application router. Authenticated
  billing requests use configured app origins, and legacy Stripe procedures
  direct callers to the subscription router.
- The Master Control matrix reads stored flags for the selected workspace and
  reloads the owner snapshot after a save. An all-workspace save writes to the
  existing workspaces.
- Square and PayPal keep processed webhook receipts intact when providers retry
  delivery. The owner and callback rehearsal uses disposable accounts and a local
  database. Provider sandbox sign-off still requires test accounts and credentials.
- Shopify OAuth stores encrypted expiring offline credentials. Sync Monitor
  imports the connected store's products and records the result. The development
  store test covered OAuth, a refreshed token and a repeat import without duplicates.
- Stripe subscription periods come from the billing item on current API payloads.
  The Stripe test sandbox covered monthly checkout, paid renewal, declined renewal
  and cancellation through signed webhook delivery.

## When you finish

Update this file: remove what is done, date what you add, and keep claims to what
you checked.
