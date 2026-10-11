# Rudrant Namkeen Website Design

Visual prototypes for Rudrant's namkeen catalogue website, intended for rudrantnamkeen.com.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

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

The user requested home and product-detail page designs before building a live website. The eventual site is an ecommerce-style product catalogue with WhatsApp inquiries, not a cart or checkout store.

## User preferences

- Brand name: Rudrant. Use a temporary logo until the user supplies their logo.
- No cart, card payments or checkout; inquiries go to WhatsApp.
- Product names come from the supplied catalogue. Prices, pack sizes, ingredients, product photos and WhatsApp number have not yet been supplied.
- Current scope is a visual prototype only; do not build or publish the live site until requested.

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
