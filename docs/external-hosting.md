# Hosting Rudrant on a Contabo VPS

The storefront is a normal React/Vite build. Its API is a Node.js/Express service backed by PostgreSQL. New product photos use S3-compatible object storage. The application does not require Replit Auth, App Storage, Replit databases, or Replit APIs.

Contabo provides the VPS; it does not automatically provide the app's database or image bucket. Choose a PostgreSQL service and S3-compatible storage separately, or operate them yourself.

## VPS and domain setup

Use an Ubuntu or Debian VPS with a public IPv4 address. In Contabo's control panel, note the assigned address, then point the domain's DNS records to it:

- `A` record for `@` → the VPS IPv4 address
- `A` record for `www` → the same address, or a `CNAME` from `www` to the apex domain
- Add an `AAAA` record only if IPv6 is configured and reachable on the VPS

Allow SSH, HTTP, and HTTPS through the VPS firewall. Install Node.js 22 or newer, pnpm, PostgreSQL client tools, and Nginx. Keep SSH access restricted to trusted accounts and keys.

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
- `HOST=127.0.0.1`: bind the API to loopback when Nginx runs on the same VPS; otherwise omit it or use the host required by your platform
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

For a single VPS, a straightforward setup is Nginx serving the static build and proxying `/api/` to the API listening only on `127.0.0.1`. Keep the API running with a process manager such as systemd so it restarts after a reboot. For example, configure `PORT=3001` in the API service environment and use an Nginx site like this, replacing the domain and build directory with the actual values:

```nginx
server {
    listen 80;
    server_name rudrantnamkeen.com www.rudrantnamkeen.com;

    root /var/www/rudrant/artifacts/rudrant-shop/dist/public;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Use a systemd service (or an equivalent process manager) for `pnpm --filter @workspace/api-server run start`, with the project directory as its working directory and the server-only variables from the environment section below. Do not place the admin password hash, session secret, database credentials, or S3 credentials in the website build or in a public file. Set `TRUST_PROXY=1` when the API sits behind this single Nginx proxy.

After DNS points to the VPS and the HTTP site responds, enable HTTPS with a trusted certificate (for example, Let's Encrypt using Certbot for Nginx). Keep HTTP redirected to HTTPS once TLS is working.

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

## Guided Contabo setup

The checked-in `deploy/contabo/README.md` explains how to create a source release, transfer it to the VPS, install the local database/API/Nginx configuration without overwriting existing Rudrant services, then point DNS and enable HTTPS. The installer deliberately does not configure the admin login or future photo uploads; those need their separate production setup.
