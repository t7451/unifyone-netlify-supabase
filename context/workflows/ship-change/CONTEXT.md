# Workflow: ship a change

## Input

A branch off `main` with one change and its reason.

| Load                                | Exclude                                       |
| ----------------------------------- | --------------------------------------------- |
| `context/references/conventions.md` | `TODO*.md`, `PLAN.md`, `AUDIT_*.md` (history) |
| The reference for the area touched  | Other references                              |

## Process

1. Write the change and its tests. New client tests must be listed in
   `vitest.config.ts`.
2. Run `pnpm check && pnpm lint && pnpm test && pnpm build`.
3. For public pages, also run `pnpm seo:gates`.
4. Open the changed screen in a browser and use it.
5. From January 1 to April 15, avoid risky changes to public routes, redirects,
   headers and the sitemap.

## Output

A pushed branch and a plain list of what was and was not verified. Merging,
deploying and schema changes need the owner's approval.

## Completion

Every command above passes and the changed behavior was seen working.
