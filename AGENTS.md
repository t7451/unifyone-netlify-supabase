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
3. Not checked: Microsoft 365 handles mail for the domain (MX), and the root
   SPF (`include:secureserver.net`) has no Microsoft entry, so mail sent from
   Outlook as @1commerce.online may fail SPF unless Microsoft DKIM is set up.

The drip backlog risk is fixed in code (2026-12-15): a subscriber gets at most
one drip per run, only inside a 72-hour window after it was due, at least 12
hours apart, and a run sends at most 50. The welcome email sent at sign-up now
marks drip 1 as done, so it is no longer sent a second time. Receiving email is
not built: nothing in the app reads inbound mail. Forward `hello@` with the DNS
host's email routing, or enable receiving on the domain in Resend.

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

**5. Terms of Service still describes credit redemption**, which no longer
exists. Needs the owner's approval for the wording. Share rewards are now off
on purpose (2026-12-16): `referral.awardSocialShare` throws
`PRECONDITION_FAILED`, and `Referrals.tsx` no longer calls it or lists share
rates; it fired whenever a share window was opened, so it was unverifiable.
Referral signups (500) and paid conversions (2000) still earn credits. Before
anyone builds redemption or share rewards again, make them verifiable.

**6. Shared rate limiting is off.** `/api/health` reports Redis `unconfigured`,
so limits are per function instance. Needs Upstash credentials from the owner.

### Revenue

**7. Judge the estimator on 2027-01-31.** Bar: 50 completed estimates. Below it,
stop rebuilding tools. The owner is posting it to drivers. The count is at
`toolUsage.counts` (admin sign-in). Subtract 2 test runs made on 2026-12-15 UTC.

**8. New tax year.** In January follow
`context/workflows/tax-year-update/CONTEXT.md`.

### Systems

**9. Social accounts** can only be connected by the platform admin, so other
tenants cannot publish.

**10. Stale branches and PRs.** Ask the owner before closing or deleting:
PR #470 (older handoff; its pageview figure is unsupported, and this file
replaces it), Dependabot PRs #457 and #459, `backup/codex-2026-10-31`,
`feat/chime-emergency-fund-placement` (no shared history with `main`).

## Not checked

- Behavior of the other tools. Their pages load; only the set-aside and
  self-employment tax calculators were also exercised.
- Sign-up, checkout and Stripe webhooks end to end.
- Search Console data (the Ahrefs plan in this session refused it).
- The tax math has not been reviewed by a tax professional.
- Whether production database tables match `drizzle/schema.ts`.

## When you finish

Update this file: remove what is done, date what you add, and keep claims to what
you checked.
