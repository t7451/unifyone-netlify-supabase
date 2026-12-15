# Public tools, quarterly estimator and analytics

## Quarterly tax estimator (`/tools/quarterly-tax-estimator`)

| Part                                                   | File                                                                                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Math (tips, business income deduction, payment timing) | `shared/quarterlyEstimate.ts`                                                                                            |
| Brackets, self-employment tax, safe harbor             | `shared/publicTax2026.ts`                                                                                                |
| Mileage rates by date                                  | `shared/mileageRates.ts`                                                                                                 |
| Form parsing and on-device save                        | `client/src/lib/estimatorForm.ts`                                                                                        |
| Page, FAQs, results, print rules                       | `client/src/pages/tools/QuarterlyTaxEstimator.tsx`, `client/src/content/taxTools.ts`, `client/src/components/estimator/` |

- Amounts never leave the browser. Saving uses `localStorage` key `uo-quarterly-2026`.
- The set-aside and self-employment calculators still use `TaxPlanningCalculator.tsx`.
- Changing FAQs changes the prerendered page through `content/routeSeo.ts`.

Not modeled: state and local tax, dependents (except entered credits), losses,
itemizing, head of household, two self-employed spouses, capital gains, the
business income deduction above the threshold, and the overtime, senior and
car-loan interest deductions.

## Analytics

- GA4 `G-4KDPPTL31R` is loaded by `client/src/lib/ga.ts`, only after analytics
  consent and only on `1commerce.online`.
- The GTM container `GTM-K2CL4G7H` has no GA4 tag. Do not add this property
  there, or page views count twice.

## Completed-estimate count

- `server/lib/toolUsage.ts` writes one blob per run to the Netlify Blobs store
  `tool-usage`: tool, UTC day, random id. No schema change.
- The page reports once per load, on production only.
- Read it as a platform admin: `toolUsage.counts` with
  `{ tool: "quarterly-tax-estimator" }`.
- It counts runs, not people, and includes the owner's own production tests.

## The Netlify API function

`netlify/api/handler.ts` is bundled by `scripts/bundle-api.mjs` into
`netlify/functions/_generated/` during `pnpm build`; `functions/server.mjs`
re-exports it. Unbundled, the function packaged thousands of files and cold
starts took about 8 seconds. Read files by `process.cwd()`, not by module path.

## Live updates

`useServerEvents` connects only for signed-in users and gives up after repeated
failures: Netlify Functions cannot hold the event stream open.
