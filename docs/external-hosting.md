# Host Rudrant on a Contabo VPS

The storefront, API, PostgreSQL database, and uploaded product photos can all run on a Contabo VPS. New product photos are stored inside the project at `artifacts/rudrant-shop/public/uploads/products`; no external bucket or storage account is required.

## Recommended: clone from GitHub and install

Use a fresh Ubuntu or Debian VPS with root/sudo access. Point the domain's DNS `A` record to the VPS IP, allow SSH/HTTP/HTTPS in the Contabo firewall, and keep ports `3001` and `5432` private. Review the DNS warning in [the Contabo deployment guide](../deploy/contabo/README.md) before changing existing records.

Install Git if needed:

```sh
sudo apt-get update
sudo apt-get install -y git
```

Clone the repository into `/opt/rudrant`:

```sh
sudo mkdir -p /opt/rudrant
sudo chown "$USER":"$USER" /opt/rudrant
git clone <your-repository-url> /opt/rudrant
cd /opt/rudrant
```

Run the installer:

```sh
sudo bash scripts/install-contabo.sh
```

It installs Node.js, PostgreSQL, Nginx, and Certbot; creates a local database and restricted database user; runs migrations and the seed command; builds the storefront and API; and configures systemd/Nginx. It asks for the domain, whether to include `www`, the admin email, and the WhatsApp number. It prompts for an admin password without displaying it, stores only its password hash, and generates the database password and session secret itself. Accept its HTTPS prompt only when DNS points to the VPS and ports 80/443 are reachable.

The installer is safe to rerun after it has created `/etc/rudrant/api.env`: it reuses the saved settings, reruns migrations and the seed command, rebuilds the app, and restarts services. It refuses to take over unrelated existing database resources or services. For an existing setup from the older installer, inspect and back up the current database and Nginx/systemd files before switching; this script will not overwrite an unmanaged site.

## Admin access and uploaded photos

- Sign in at `https://your-domain/admin/login` with the email and password chosen during installation.
- Admin credentials and session settings live only in `/etc/rudrant/api.env`, owned by root and readable by the API service account. Never put their values in source control or the frontend build.
- The API listens on `127.0.0.1:3001`; Nginx proxies `/api/` on the same domain so the secure admin cookie works.
- Uploaded JPEG, PNG, and WebP photos are authenticated, validated, and stored in `artifacts/rudrant-shop/public/uploads/products`. Nginx serves them at `/uploads/products/...`.
- The uploads directory is ignored by Git. Keep it on the VPS and include it in backups; do not delete it when updating code.
- The initial catalogue photos are bundled under `artifacts/rudrant-shop/public/images/products`. The API sitemap at `/api/sitemap.xml` includes published products, and `robots.txt` points to it and excludes admin routes.

## Release archive option

If you prefer to transfer a prepared source archive instead of cloning on the VPS, run `bash scripts/package-contabo-release.sh` in the workspace and follow [the Contabo deployment guide](../deploy/contabo/README.md). Its `deploy/contabo/install.sh` entry point calls the same complete installer, including admin credentials and local photo uploads.

## Updating the site

Keep the checkout at `/opt/rudrant`. Temporarily return its ownership to your login user, pull the changes, then rerun the installer. The installer restores ownership to the service account and restarts the app:

```sh
sudo chown -R "$(id -un)":"$(id -gn)" /opt/rudrant
cd /opt/rudrant
git pull
sudo bash scripts/install-contabo.sh
```

Make sure the account running `git pull` can authenticate with GitHub if the repository is private.

Useful checks:

```sh
sudo systemctl status rudrant-api
sudo journalctl -u rudrant-api -n 100
curl -fsS https://your-domain/api/healthz
```

To apply future database schema changes, generate and review a migration before applying it:

```sh
pnpm --filter @workspace/db run generate
pnpm --filter @workspace/db run migrate
```

## Backups

PostgreSQL and uploaded photos are stored on the VPS. Back up both the database and `artifacts/rudrant-shop/public/uploads/products` to storage separate from the VPS. Git updates do not include admin-uploaded photos.

## Manual deployment configuration

For a manual install, start with `.env.example`. Set `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, and `LOCAL_UPLOADS_DIR` on the server. Set `PUBLIC_SITE_URL`, `HOST=127.0.0.1`, and `TRUST_PROXY=1` for the single-Nginx-proxy setup. `VITE_RUDRANT_WHATSAPP_NUMBER` and `VITE_SITE_URL` must be set before building the storefront. Never place server secrets in frontend variables; only variables beginning with `VITE_` are compiled into the public website.
