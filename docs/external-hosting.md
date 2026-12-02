# Hosting Rudrant outside Replit

The storefront is a normal React/Vite build. Its API is a Node.js/Express service backed by PostgreSQL. New product photos use S3-compatible object storage. The application does not require Replit Auth, App Storage, Replit databases, or Replit APIs.

## Requirements

- Node.js 22 or newer and pnpm
- A PostgreSQL database
- An S3-compatible bucket for product images added later in the admin
- A Node host and static web host that can share one site origin, or a reverse proxy that routes `/api` to the Node service

## Environment

Start from `.env.example`. Set these values in the external host's environment manager:

- `DATABASE_URL`: PostgreSQL connection string
- `ADMIN_EMAIL`: one admin login email
- `ADMIN_PASSWORD_HASH`: generate with `pnpm --filter @workspace/api-server run hash-admin-password`; the prompt hides the password
- `SESSION_SECRET`: long random value, for example from `openssl rand -base64 48`
- `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_PUBLIC_BASE_URL`
- `S3_ENDPOINT`: only when the storage provider requires a custom endpoint
- `S3_FORCE_PATH_STYLE=true`: only for providers that require path-style bucket URLs
- `VITE_RUDRANT_WHATSAPP_NUMBER`: business number in international digits, without `+` or spaces
- `VITE_SITE_URL` and `PUBLIC_SITE_URL`: the public site origin, `https://rudrantnamkeen.com`
- `TRUST_PROXY=1`: when the API is behind one trusted reverse proxy

Never put secret values in `.env.example`, source control, or frontend variables. Only variables beginning with `VITE_` are compiled into the public website.

## Database setup

The SQL migration files are checked in under `lib/db/drizzle/`. On a new external database:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/db run migrate
pnpm --filter @workspace/db run seed
```

The seed command inserts the initial 43 products and six categories only when the products table is empty. Run it once when setting up a new database; it intentionally will not overwrite a catalogue that an admin has already edited.

For schema changes, generate and review migrations before applying them:

```sh
pnpm --filter @workspace/db run generate
pnpm --filter @workspace/db run migrate
```

## Build and run

Set `VITE_RUDRANT_WHATSAPP_NUMBER` before building the storefront:

```sh
pnpm --filter @workspace/rudrant-shop run build
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/api-server run start
```

The website's static files are written to `artifacts/rudrant-shop/dist/public`. Serve that directory from the website root. Run the API with the host-provided `PORT` and route `/api` to that service on the same origin. Same-origin routing is required for the secure admin cookie; do not expose the admin API through a permissive wildcard CORS policy.

The API serves a dynamic sitemap at `/api/sitemap.xml`, including published product pages. The bundled `robots.txt` points search engines to it and excludes the admin routes.

The starting catalogue photos are bundled with the website under `artifacts/rudrant-shop/public/images/products`. They do not rely on the original Replit preview or storage.

## Image bucket

Set `S3_PUBLIC_BASE_URL` to the public CDN or HTTPS base URL used to read uploaded product images. The app creates short-lived signed `PUT` URLs; access keys stay on the server. Do not enable anonymous write access.

Configure bucket CORS for the actual storefront origin. Example for `https://rudrantnamkeen.com`:

```json
[
  {
    "AllowedOrigins": [
      "https://rudrantnamkeen.com",
      "https://www.rudrantnamkeen.com"
    ],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

The configured public base URL must be able to read uploaded image objects. Keep bucket credentials private and restrict them to the required bucket operations.
