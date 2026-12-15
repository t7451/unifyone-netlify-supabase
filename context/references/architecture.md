# Architecture

### Folder Structure

```
client/           # React/Vite frontend
  src/
    _core/        # Internal hooks and context setup
    components/   # 70+ UI components (shadcn/ui + custom)
    pages/        # 57+ page routes
    contexts/     # React context providers
    hooks/        # Custom React hooks
    lib/          # Utility functions

server/           # Express + tRPC backend
  _core/          # Server entry, tRPC setup, context, OAuth
  routers/        # 30+ tRPC routers
  lib/            # Auth, DB helpers
  *.ts            # Service modules (stripe, paypal, shopify, etc.)

shared/           # Shared types, errors, constants (client + server)
drizzle/          # Schema, relations, SQL migrations
scripts/          # Seed data and deployment helpers
```

### Key Patterns

- **tRPC**: All client–server communication is type-safe via tRPC (no REST endpoints)
- **Multi-tenancy**: All DB tables include `tenantId`; tenant isolation enforced via JWT claims
- **Drizzle ORM**: Schema-first with typed migrations; 22 migration files; schema in `drizzle/schema.ts`
- **Routing**: Wouter (lightweight) for frontend; 57+ page components
- **Path aliases**: `@/*` → `client/src/*`, `@shared/*` → `shared/*`
- **Webhooks**: Stripe, Shopify, n8n — always verify signatures before processing
- **Deployment**: Docker (Node 22 Alpine multi-stage), Netlify for frontend, GitHub Actions CI/CD

## Environment & Config

- Copy `.env.example` to `.env` for local development
- Database URL set via `DATABASE_URL` (PostgreSQL)
- Stripe, PayPal, Square, Shopify, Supabase, AWS S3 keys are all required for full functionality
- JWT secret set via `JWT_SECRET`
