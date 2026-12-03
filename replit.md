# Rudrant Namkeen Storefront

An external-hostable Rudrant namkeen catalogue website for rudrantnamkeen.com, with a customer storefront, WhatsApp inquiries, and a protected product/category admin.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/db run seed` — seed the initial Rudrant catalogue into an empty products table
- `pnpm --filter @workspace/api-server run hash-admin-password` — generate an admin password hash interactively
- Required env: `DATABASE_URL` — Postgres connection string
- See `docs/external-hosting.md` and `.env.example` for portable external deployment and storage configuration.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

The live site is an ecommerce-style product catalogue with WhatsApp inquiries, not a cart or checkout store. The customer storefront and admin are in `artifacts/rudrant-shop`; the shared API and database are implemented in `artifacts/api-server` and `lib/db`.

## User preferences

- Brand name: Rudrant. Use a temporary logo until the user supplies their logo.
- No cart, card payments or checkout; inquiries go to WhatsApp.
- WhatsApp number: `+91 92651 79592`; configure it with `VITE_RUDRANT_WHATSAPP_NUMBER`.
- Product names and photography come from the supplied catalogue. Do not invent prices, pack sizes, ingredients, or product claims.
- Build for a Contabo VPS with local PostgreSQL (`DATABASE_URL`) and product photos stored under `artifacts/rudrant-shop/public/uploads/products`. Do not make the live app depend on Replit Auth, App Storage, S3, or Replit-only APIs.
- Admin sign-in uses `ADMIN_EMAIL`, a scrypt `ADMIN_PASSWORD_HASH`, and `SESSION_SECRET`; never commit or print credentials.

## Gotchas

- External hosting should serve the Vite build and proxy `/api` to the Express server on the same origin so the admin cookie works without permissive cross-origin settings.
- Product uploads are authenticated, saved to the project-local uploads directory, and served by the external web server at `/uploads/products/`.
- Apply checked-in database migrations to a new external Postgres database, then run the catalogue seed once. Do not rely on data in the Replit development database for the external deployment.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
