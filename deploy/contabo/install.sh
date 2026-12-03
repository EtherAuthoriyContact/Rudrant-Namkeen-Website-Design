#!/usr/bin/env bash
set -Eeuo pipefail

DOMAIN="rudrantnamkeen.com"
WWW_DOMAIN="www.rudrantnamkeen.com"
DB_ROLE="rudrant_app"
DB_NAME="rudrant"
API_PORT="3001"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="/etc/rudrant/rudrant.env"
NGINX_AVAILABLE="/etc/nginx/sites-available/rudrant"
NGINX_ENABLED="/etc/nginx/sites-enabled/rudrant"
SERVICE_FILE="/etc/systemd/system/rudrant-api.service"

fail() {
  printf 'Setup stopped: %s\n' "$1" >&2
  exit 1
}

[[ "${EUID}" -eq 0 ]] || fail "Run this installer with sudo from the extracted project directory."
[[ -f "$APP_DIR/pnpm-workspace.yaml" ]] || fail "Could not find the project root."

if [[ ! -r /etc/os-release ]]; then
  fail "This setup supports Ubuntu or Debian only."
fi
# shellcheck disable=SC1091
source /etc/os-release
[[ "${ID:-}" == "ubuntu" || "${ID:-}" == "debian" ]] || fail "This setup supports Ubuntu or Debian only."

command -v node >/dev/null || fail "Install Node.js 22 or newer first."
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || fail "Node.js 22 or newer is required."
command -v pnpm >/dev/null || fail "Install pnpm 10.26.1 first."
[[ "$(pnpm --version)" == "10.26.1" ]] || fail "This release expects pnpm 10.26.1; activate that version with Corepack."
NODE_BIN="$(command -v node)"

[[ ! -e "$ENV_FILE" ]] || fail "$ENV_FILE already exists. The installer will not overwrite it."
[[ ! -e "$NGINX_AVAILABLE" && ! -e "$NGINX_ENABLED" ]] || fail "A Rudrant Nginx site already exists; inspect it before retrying."
[[ ! -e "$SERVICE_FILE" ]] || fail "$SERVICE_FILE already exists; inspect it before retrying."

if grep -RqsE 'rudrantnamkeen\.com' /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null; then
  fail "An enabled Nginx site already mentions rudrantnamkeen.com. Review it before continuing."
fi

printf 'Installing PostgreSQL and Nginx packages...\n'
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl iproute2 openssl postgresql postgresql-contrib nginx \
  certbot python3-certbot-nginx
systemctl enable --now postgresql
systemctl enable --now nginx

if ss -H -ltn "sport = :${API_PORT}" | grep -q .; then
  fail "Port ${API_PORT} is already in use."
fi

cd "$APP_DIR"
printf 'Installing workspace dependencies and building the app...\n'
pnpm install --frozen-lockfile
VITE_RUDRANT_WHATSAPP_NUMBER=919265179592 \
VITE_SITE_URL="https://${DOMAIN}" \
  pnpm --filter @workspace/rudrant-shop run build
pnpm --filter @workspace/api-server run build

command -v runuser >/dev/null || fail "The runuser command is required."
if runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = '${DB_ROLE}'" | grep -q 1; then
  fail "PostgreSQL role ${DB_ROLE} already exists; inspect it before retrying."
fi
if runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'" | grep -q 1; then
  fail "PostgreSQL database ${DB_NAME} already exists; inspect it before retrying."
fi

DB_PASSWORD="$(openssl rand -hex 32)"
runuser -u postgres -- psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE ${DB_ROLE} LOGIN PASSWORD '${DB_PASSWORD}';
CREATE DATABASE ${DB_NAME} OWNER ${DB_ROLE};
SQL

install -d -o root -g root -m 0750 /etc/rudrant
# Keep the generated password only in this installer process and the root-only
# service environment file; never print it or write it into the app.
DATABASE_URL="postgresql://${DB_ROLE}:${DB_PASSWORD}@127.0.0.1:5432/${DB_NAME}"

umask 077
cat > "$ENV_FILE" <<EOF
DATABASE_URL=${DATABASE_URL}
NODE_ENV=production
HOST=127.0.0.1
PORT=${API_PORT}
TRUST_PROXY=1
PUBLIC_SITE_URL=https://${DOMAIN}
EOF
chmod 600 "$ENV_FILE"

printf 'Preparing the catalogue database...\n'
DATABASE_URL="$DATABASE_URL" pnpm --filter @workspace/db run migrate
DATABASE_URL="$DATABASE_URL" pnpm --filter @workspace/db run seed

cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=Rudrant Namkeen API
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=${APP_DIR}
EnvironmentFile=${ENV_FILE}
Environment=PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=${NODE_BIN} --enable-source-maps artifacts/api-server/dist/index.mjs
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
EOF
chmod 644 "$SERVICE_FILE"

cat > "$NGINX_AVAILABLE" <<EOF
server {
    listen 80;
    server_name ${DOMAIN} ${WWW_DOMAIN};
    server_tokens off;
    root ${APP_DIR}/artifacts/rudrant-shop/dist/public;
    index index.html;
    client_max_body_size 1m;

    location /api/ {
        proxy_pass http://127.0.0.1:${API_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

ln -s "$NGINX_AVAILABLE" "$NGINX_ENABLED"
nginx -t
systemctl daemon-reload
systemctl enable --now rudrant-api.service
systemctl reload nginx

printf 'Checking the local API and Nginx routes...\n'
for _ in {1..15}; do
  if curl --fail --silent http://127.0.0.1:${API_PORT}/api/healthz >/dev/null; then
    break
  fi
  sleep 2
done
curl --fail --silent http://127.0.0.1:${API_PORT}/api/healthz >/dev/null \
  || fail "The API did not become healthy. Check: journalctl -u rudrant-api.service -n 100"
curl --fail --silent --resolve "${DOMAIN}:80:127.0.0.1" "http://${DOMAIN}/api/catalog" >/dev/null \
  || fail "Nginx could not reach the API catalogue endpoint."

unset DATABASE_URL
unset DB_PASSWORD
printf '\nHTTP setup is complete. Check DNS and enable HTTPS using the README instructions.\n'
printf 'The admin login and new photo uploads still need their separate production configuration.\n'
