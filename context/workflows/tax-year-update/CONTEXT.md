# Workflow: move the tax tools to a new year

## Input

The IRS Form 1040-ES, mileage rates and inflation adjustments for the new year.

| Load                                                                               | Exclude                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------------- |
| `context/references/public-tools.md`                                               | Persistence, auth and billing references |
| `shared/publicTax2026.ts`, `shared/quarterlyEstimate.ts`, `shared/mileageRates.ts` | State tax guides                         |

## Process

1. Check every constant against the IRS source; record the URL and review date
   in the file header.
2. Update brackets, standard deduction, Social Security wage base, mileage
   rates, tips and business income limits, and due dates.
3. Work one example by hand and put those numbers in the tests.
4. Update page copy, FAQs, `routeSeo` and the saved-form storage key.

## Output

Updated tools whose text, math and tests name the same year and rates.

## Completion

`context/workflows/ship-change` completes and no old-year date is left on a page.
