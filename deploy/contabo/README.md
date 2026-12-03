# Contabo setup for Rudrant

Rudrant includes a self-contained installer for a fresh Ubuntu or Debian Contabo VPS. It installs the storefront, API, local PostgreSQL database, secure admin sign-in, local product-photo uploads, Nginx, and optional HTTPS. No S3-compatible bucket or external database account is required.

For the GitHub checkout flow, see [the hosting guide](../../docs/external-hosting.md). This guide describes the optional source-archive transfer flow.

## Before you start

- Use a fresh VPS with root access. The installer stops rather than overwriting an unrelated PostgreSQL database, Nginx site, or systemd service.
- Allow SSH, HTTP (80), and HTTPS (443) in the Contabo firewall. Do not expose PostgreSQL (5432) or the API (3001) to the internet.
- The archive installer needs no GitHub credentials on the VPS. Do not send SSH private keys, passwords, or database credentials in chat.

## Make and transfer a release

From the project root, create a source archive:

```sh
bash scripts/package-contabo-release.sh
```

Download `generated-artifacts/rudrant-contabo-release.tar.gz` from the workspace Files pane. From your computer, upload it to the VPS:

```sh
scp rudrant-contabo-release.tar.gz root@YOUR_CONTABO_IPV4:/tmp/
ssh root@YOUR_CONTABO_IPV4
```

On the VPS:

```sh
mkdir -p /opt/rudrant
tar -xzf /tmp/rudrant-contabo-release.tar.gz -C /opt/rudrant
cd /opt/rudrant
bash deploy/contabo/install.sh
```

The archive entry point delegates to `scripts/install-contabo.sh`. The installer installs Node.js 22+, pnpm, PostgreSQL, Nginx, and Certbot; creates a local database and restricted database user; applies migrations and seeds the starting catalogue only when it is empty; builds the app; and starts the API service.

It asks for the domain, whether to include `www`, the admin email, WhatsApp number, and an admin password. The password prompt does not echo the password, and only its scrypt hash is saved in `/etc/rudrant/api.env`. The database password and session secret are generated automatically. Uploaded product images are saved under `/opt/rudrant/artifacts/rudrant-shop/public/uploads/products`.

## DNS and HTTPS

A previous DNS check found `rudrantnamkeen.com` pointed to `3.33.130.190` and `15.197.148.33`, with HTTP returning `403` and HTTPS closing without a response. Verify the current DNS records before changing them; updating these records will route visitors away from the existing targets and to the Contabo VPS.

If that is intended, point the `A` records for `@` and `www` to the VPS IPv4 address. Add `AAAA` records only if IPv6 is enabled on the VPS and firewall. Accept the installer's HTTPS prompt only after DNS resolves to this VPS and inbound port 80 is open. If HTTPS was skipped, run:

```sh
certbot --nginx --redirect -d rudrantnamkeen.com -d www.rudrantnamkeen.com
```

Only include `www` if its DNS record points to the VPS. Verify the setup:

```sh
curl -fsS https://rudrantnamkeen.com/api/healthz
curl -fsS https://rudrantnamkeen.com/api/catalog
systemctl status rudrant-api.service --no-pager
```

## Updates and backups

For code updates, follow [the GitHub checkout update steps](../../docs/external-hosting.md#updating-the-site). Do not delete the `public/uploads/products` directory; its contents are intentionally ignored by Git.

Back up both PostgreSQL and the uploads directory to storage separate from the VPS. Do not include `/etc/rudrant/api.env` in a public archive or Git commit.
