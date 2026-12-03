# Contabo setup for Rudrant

This guide prepares a fresh Ubuntu or Debian VPS for the Rudrant catalogue. It serves the static storefront through Nginx and keeps the API and PostgreSQL on the VPS. It does not configure admin sign-in or future photo uploads; those remain covered by the separate admin setup.

## Before you start

- Use a fresh VPS, or confirm that no existing service uses port `3001`, PostgreSQL role/database `rudrant_app`/`rudrant`, or the Rudrant domain in Nginx. The installer deliberately stops rather than overwrite those resources.
- You need root/sudo access to that VPS and a way to transfer the release archive. Never send SSH private keys, passwords, or database credentials in chat.
- Install Node.js 22 or newer. On Ubuntu/Debian, one option is NodeSource's Node 22 apt repository:

  ```sh
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl gnupg
  sudo install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
    | sudo gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" \
    | sudo tee /etc/apt/sources.list.d/nodesource.list
  sudo apt-get update
  sudo apt-get install -y nodejs
  sudo npm install --global pnpm@10.26.1
  node --version
  pnpm --version
  ```

- In the Contabo firewall (and UFW if enabled), allow SSH, HTTP (80), and HTTPS (443). Do not expose PostgreSQL or the API port (3001) to the internet.

## Make and transfer a release

From the project root in Replit, create a clean source archive:

```sh
bash scripts/package-contabo-release.sh
```

Download `generated-artifacts/rudrant-contabo-release.tar.gz` from the workspace Files pane. From your own computer, upload it to the VPS (replace the example address with the VPS IPv4 shown in Contabo):

```sh
scp rudrant-contabo-release.tar.gz root@YOUR_CONTABO_IPV4:/tmp/
ssh root@YOUR_CONTABO_IPV4
```

The SSH command uses your own local SSH configuration; do not copy private keys into the project. On the VPS:

```sh
mkdir -p /opt/rudrant
tar -xzf /tmp/rudrant-contabo-release.tar.gz -C /opt/rudrant
cd /opt/rudrant
bash deploy/contabo/install.sh
```

The installer installs PostgreSQL, Nginx, and Certbot; creates a new local database with a generated password in `/etc/rudrant/rudrant.env` (mode `600`); applies migrations and the initial catalogue seed; builds the app; and enables a systemd API service. It never prints the generated database password. The API listens on localhost only, behind Nginx.

## Point the domain and enable HTTPS

The current public DNS for `rudrantnamkeen.com` resolves to `3.33.130.190` and `15.197.148.33`; HTTP currently returns `403`, and HTTPS closes without a response. Changing the domain records will route visitors away from those current targets to the Contabo VPS. Confirm that is intended before editing DNS.

In the DNS provider, point these records to the Contabo VPS IPv4:

- `A` record `@` → `YOUR_CONTABO_IPV4`
- `A` record `www` → `YOUR_CONTABO_IPV4` (or `CNAME` `www` → `rudrantnamkeen.com`)
- Only add `AAAA` records if IPv6 is enabled on the VPS and in the Contabo firewall.

Wait for DNS to return the VPS address, then run on the VPS:

```sh
certbot --nginx --redirect -d rudrantnamkeen.com -d www.rudrantnamkeen.com
```

Use a real email address when Certbot prompts. After it succeeds, verify:

```sh
curl -fsS https://rudrantnamkeen.com/api/healthz
curl -fsS https://rudrantnamkeen.com/api/catalog
systemctl status rudrant-api.service --no-pager
```

The catalogue pages and bundled product photos are served by Nginx. Admin sign-in and new photo uploads need their own production configuration and should not be considered ready until the separate admin setup is complete.

## Updating a release

Create and transfer a new archive using the same process. Back up the database first. Do not run the initial seed command again on an edited catalogue. After replacing files, reinstall dependencies, run reviewed migrations if any, rebuild both packages, and restart:

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/rudrant-shop run build
pnpm --filter @workspace/api-server run build
systemctl restart rudrant-api.service
```
