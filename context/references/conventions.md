# Coding Conventions

### TypeScript

- Strict mode is **on** — avoid `any` (lint warning), avoid non-null assertions (lint warning)
- Use `const` over `let`; never use `var`
- Unused variables are an **error** — prefix intentionally unused vars with `_`
- Module resolution: `bundler` mode; use path aliases (`@/`, `@shared/`)

### ESLint (flat config)

- `react-hooks/rules-of-hooks` is enforced — always follow rules of hooks
- `react-refresh/only-export-components` — only export components from page/component files
- Max 20 lint warnings allowed in pre-commit; keep warnings minimal

### Prettier

- Double quotes, semicolons, 2-space indent
- Print width: 80, trailing comma: `es5`, arrow parens: omit when single arg
- End of line: LF

### UI / Styling

- Use **shadcn/ui** components (Radix UI + Tailwind CSS); config in `components.json`
- Tailwind CSS 4 with CSS variables for theming (base color: neutral)
- Class merging via `cn()` utility from `@/lib/utils`
- New York variant for shadcn components

### Testing

- Tests live alongside source in `server/` (`.test.ts` / `.spec.ts`)
- Test utilities in `server/__tests__/`
- Run `pnpm test` before pushing new server-side logic
