#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
ENV_DIR="/etc/rudrant"
ENV_FILE="$ENV_DIR/api.env"
DB_NAME="rudrant"
DB_USER="rudrant_app"
SERVICE_NAME="rudrant-api"
NGINX_SITE="/etc/nginx/sites-available/rudrant"
NGINX_ENABLED_SITE="/etc/nginx/sites-enabled/rudrant"
UPLOAD_DIR="$APP_DIR/artifacts/rudrant-shop/public/uploads/products"
HAD_SERVER_ENV=false
if [[ -f "$ENV_FILE" ]]; then
  HAD_SERVER_ENV=true
fi

fail() {
  printf 'Install stopped: %s\n' "$*" >&2
  exit 1
}

info() {
  printf '\n==> %s\n' "$*"
}

read_env_value() {
  local key="$1"
  awk -v key="$key" 'index($0, key "=") == 1 { sub(/^[^=]*=/, ""); print; exit }' "$ENV_FILE"
}

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  fail "Run this script with sudo: sudo bash scripts/install-contabo.sh"
fi
if [[ ! -f "$APP_DIR/pnpm-lock.yaml" || ! -f "$APP_DIR/lib/db/drizzle.config.ts" ]]; then
  fail "Run this script from the Rudrant repository checkout."
fi
if [[ ! -f /etc/os-release ]]; then
  fail "This installer supports Ubuntu and Debian only."
fi
# shellcheck disable=SC1091
source /etc/os-release
if [[ "${ID:-}" != "ubuntu" && "${ID:-}" != "debian" ]]; then
  fail "This installer supports Ubuntu and Debian only; detected ${PRETTY_NAME:-unknown OS}."
fi
if [[ ! -d /run/systemd/system ]]; then
  fail "systemd is required for the API service."
fi
if [[ -L "$ENV_FILE" ]]; then
  fail "$ENV_FILE must not be a symbolic link."
fi
if [[ "$APP_DIR" == *" "* ]]; then
  fail "Keep the repository path free of spaces; /opt/rudrant is recommended."
fi

if [[ "$HAD_SERVER_ENV" == true ]]; then
  info "Existing server settings found; reusing them without replacing credentials."
  SITE_DOMAIN="$(read_env_value SITE_DOMAIN)"
  SITE_NAMES="$(read_env_value SITE_NAMES)"
  WHATSAPP_NUMBER="$(read_env_value WHATSAPP_NUMBER)"
  ADMIN_EMAIL="$(read_env_value ADMIN_EMAIL)"
  ADMIN_PASSWORD_HASH="$(read_env_value ADMIN_PASSWORD_HASH)"
  SESSION_SECRET="$(read_env_value SESSION_SECRET)"
  DATABASE_URL="$(read_env_value DATABASE_URL)"
  PUBLIC_SITE_URL="$(read_env_value PUBLIC_SITE_URL)"
  LOCAL_UPLOADS_DIR="$(read_env_value LOCAL_UPLOADS_DIR)"
  if [[ -z "$SITE_DOMAIN" || -z "$SITE_NAMES" || -z "$DATABASE_URL" || -z "$ADMIN_PASSWORD_HASH" || -z "$WHATSAPP_NUMBER" || -z "$SESSION_SECRET" || -z "$PUBLIC_SITE_URL" ]]; then
    fail "$ENV_FILE is missing installer settings; restore it from a backup before continuing."
  fi
  if [[ "$LOCAL_UPLOADS_DIR" != "$UPLOAD_DIR" ]]; then
    fail "LOCAL_UPLOADS_DIR must remain inside this checkout at $UPLOAD_DIR."
  fi
else
  read -r -p "Public site domain [rudrantnamkeen.com]: " SITE_DOMAIN
  SITE_DOMAIN="${SITE_DOMAIN:-rudrantnamkeen.com}"
  if [[ ! "$SITE_DOMAIN" =~ ^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$ ]]; then
    fail "Enter a valid domain name using letters, numbers, dots, and hyphens."
  fi

  read -r -p "Also serve www.$SITE_DOMAIN? [Y/n]: " INCLUDE_WWW
  SITE_NAMES="$SITE_DOMAIN"
  if [[ ! "$INCLUDE_WWW" =~ ^[Nn]$ ]]; then
    SITE_NAMES="$SITE_DOMAIN www.$SITE_DOMAIN"
  fi

  read -r -p "Admin sign-in email: " ADMIN_EMAIL
  if [[ ! "$ADMIN_EMAIL" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]]; then
    fail "Enter a valid admin email address."
  fi

  WHATSAPP_NUMBER="919265179592"
  read -r -p "WhatsApp number in international digits [$WHATSAPP_NUMBER]: " INPUT_WHATSAPP
  WHATSAPP_NUMBER="${INPUT_WHATSAPP:-$WHATSAPP_NUMBER}"
  if [[ ! "$WHATSAPP_NUMBER" =~ ^[0-9]{6,18}$ ]]; then
    fail "Enter the WhatsApp number using 6–18 digits without spaces or a plus sign."
  fi

  PUBLIC_SITE_URL="https://$SITE_DOMAIN"
  LOCAL_UPLOADS_DIR="$UPLOAD_DIR"
fi
if [[ ! "$SITE_DOMAIN" =~ ^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$ ]]; then
  fail "The configured site domain is invalid."
fi
if [[ ! "$WHATSAPP_NUMBER" =~ ^[0-9]{6,18}$ ]]; then
  fail "The configured WhatsApp number must contain 6–18 digits."
fi
if [[ ! "$ADMIN_EMAIL" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]]; then
  fail "The configured admin email is invalid."
fi
if [[ "$SITE_NAMES" != "$SITE_DOMAIN" && "$SITE_NAMES" != "$SITE_DOMAIN www.$SITE_DOMAIN" ]]; then
  fail "The configured Nginx domain names are invalid."
fi
if [[ "$PUBLIC_SITE_URL" != "https://$SITE_DOMAIN" ]]; then
  fail "PUBLIC_SITE_URL must be https://$SITE_DOMAIN."
fi
if [[ "$HAD_SERVER_ENV" == true ]]; then
  if [[ ! "$SESSION_SECRET" =~ ^.{32,}$ ]]; then
    fail "The configured session secret is missing or too short."
  fi
  if [[ "$ADMIN_PASSWORD_HASH" != scrypt\$16384\$8\$1\$* ]]; then
    fail "The configured admin password hash is invalid."
  fi
fi

if [[ -e "/etc/systemd/system/$SERVICE_NAME.service" ]] &&
  ! grep -q "Managed by scripts/install-contabo.sh" "/etc/systemd/system/$SERVICE_NAME.service"; then
  fail "A different $SERVICE_NAME.service already exists; refusing to replace it."
fi
if [[ -e "$NGINX_SITE" ]] && ! grep -q "Managed by scripts/install-contabo.sh" "$NGINX_SITE"; then
  fail "A different Rudrant Nginx site already exists; refusing to replace it."
fi
if [[ -d "$NGINX_ENABLED_SITE" && ! -L "$NGINX_ENABLED_SITE" ]]; then
  fail "A directory exists at $NGINX_ENABLED_SITE; refusing to replace it."
fi
if [[ -e "$NGINX_ENABLED_SITE" || -L "$NGINX_ENABLED_SITE" ]]; then
  if [[ "$(readlink -f "$NGINX_ENABLED_SITE")" != "$NGINX_SITE" ]]; then
    fail "A different Nginx site is already enabled as rudrant; refusing to replace it."
  fi
fi

info "Installing system packages"
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl gnupg openssl postgresql postgresql-contrib \
  nginx certbot python3-certbot-nginx

NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
fi
if (( NODE_MAJOR < 22 )); then
  info "Installing Node.js 22"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi
node --version
npm install --global pnpm@10.26.1
systemctl enable --now postgresql nginx

if [[ "$HAD_SERVER_ENV" == false ]]; then
  if runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER'" | grep -q '^1$' ||
    runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q '^1$'; then
    fail "A local Rudrant database role or database already exists; refusing to change it."
  fi
fi

if ! id rudrant >/dev/null 2>&1; then
  useradd --system --home-dir /nonexistent --shell /usr/sbin/nologin rudrant
fi
chown -R rudrant:rudrant "$APP_DIR"
install -d -o rudrant -g rudrant -m 0755 "$UPLOAD_DIR"

if [[ "$HAD_SERVER_ENV" == false ]]; then
  info "Generating the admin password hash"
  ADMIN_PASSWORD_HASH="$(node "$APP_DIR/artifacts/api-server/scripts/hash-admin-password.mjs")"
  if [[ ! "$ADMIN_PASSWORD_HASH" =~ ^ADMIN_PASSWORD_HASH=scrypt\$ ]]; then
    fail "The password hash could not be generated."
  fi
  ADMIN_PASSWORD_HASH="${ADMIN_PASSWORD_HASH#ADMIN_PASSWORD_HASH=}"
  DB_PASSWORD="$(openssl rand -hex 24)"
  DATABASE_URL="postgresql://$DB_USER:$DB_PASSWORD@127.0.0.1:5432/$DB_NAME"
  SESSION_SECRET="$(openssl rand -base64 48 | tr -d '\n')"
  umask 077
  install -d -o root -g rudrant -m 0750 "$ENV_DIR"
  cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=3001
HOST=127.0.0.1
TRUST_PROXY=1
SITE_DOMAIN=$SITE_DOMAIN
SITE_NAMES=$SITE_NAMES
WHATSAPP_NUMBER=$WHATSAPP_NUMBER
DATABASE_URL=$DATABASE_URL
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD_HASH=$ADMIN_PASSWORD_HASH
SESSION_SECRET=$SESSION_SECRET
PUBLIC_SITE_URL=$PUBLIC_SITE_URL
LOCAL_UPLOADS_DIR=$LOCAL_UPLOADS_DIR
EOF
  chown root:rudrant "$ENV_FILE"
  chmod 0640 "$ENV_FILE"
else
  DB_PASSWORD="${DATABASE_URL#*://$DB_USER:}"
  DB_PASSWORD="${DB_PASSWORD%%@*}"
  if [[ "$DB_PASSWORD" == "$DATABASE_URL" || ! "$DB_PASSWORD" =~ ^[a-f0-9]+$ ]]; then
    fail "The existing DATABASE_URL is not the local URL format created by this installer."
  fi
  install -d -o root -g rudrant -m 0750 "$ENV_DIR"
fi
chown root:rudrant "$ENV_FILE"
chmod 0640 "$ENV_FILE"

if ! runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER'" | grep -q '^1$'; then
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASSWORD';
SQL
else
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 <<SQL
ALTER ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASSWORD';
SQL
fi

if ! runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q '^1$'; then
  runuser -u postgres -- createdb --owner="$DB_USER" "$DB_NAME"
else
  DB_OWNER="$(runuser -u postgres -- psql -tAc "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = '$DB_NAME'" | tr -d '[:space:]')"
  if [[ "$DB_OWNER" != "$DB_USER" ]]; then
    fail "Database $DB_NAME already exists with another owner; it was not changed."
  fi
fi

info "Installing app dependencies, applying database migrations, and building the site"
runuser -u rudrant -- env \
  APP_DIR="$APP_DIR" \
  DATABASE_URL="$DATABASE_URL" \
  PUBLIC_SITE_URL="$PUBLIC_SITE_URL" \
  WHATSAPP_NUMBER="$WHATSAPP_NUMBER" \
  bash -c '
    set -e
    cd "$APP_DIR"
    pnpm install --frozen-lockfile
    pnpm --filter @workspace/db run migrate
    pnpm --filter @workspace/db run seed
    pnpm --filter @workspace/api-server run build
    VITE_SITE_URL="$PUBLIC_SITE_URL" \
      VITE_RUDRANT_WHATSAPP_NUMBER="$WHATSAPP_NUMBER" \
      pnpm --filter @workspace/rudrant-shop run build
  '

info "Installing the API service"
cat > "/etc/systemd/system/$SERVICE_NAME.service" <<EOF
# Managed by scripts/install-contabo.sh
[Unit]
Description=Rudrant API
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=rudrant
Group=rudrant
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
ExecStart=/usr/bin/node --enable-source-maps $APP_DIR/artifacts/api-server/dist/index.mjs
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=$UPLOAD_DIR
UMask=0022

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable "$SERVICE_NAME"
systemctl restart "$SERVICE_NAME"

info "Configuring Nginx"
cat > "$NGINX_SITE" <<EOF
# Managed by scripts/install-contabo.sh
server {
    listen 80;
    listen [::]:80;
    server_name $SITE_NAMES;
    root $APP_DIR/artifacts/rudrant-shop/dist/public;
    index index.html;
    client_max_body_size 10m;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location ^~ /uploads/products/ {
        alias $UPLOAD_DIR/;
        autoindex off;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header X-Content-Type-Options "nosniff";
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF
ln -sfn "$NGINX_SITE" /etc/nginx/sites-enabled/rudrant
nginx -t
systemctl reload nginx

read -r -p "Request a Let's Encrypt HTTPS certificate now? DNS must point here. [Y/n]: " ENABLE_TLS
if [[ ! "$ENABLE_TLS" =~ ^[Nn]$ ]]; then
  CERTBOT_DOMAINS=()
  for name in $SITE_NAMES; do
    CERTBOT_DOMAINS+=(-d "$name")
  done
  if ! certbot --nginx --non-interactive --agree-tos --redirect --keep-until-expiring \
    --email "$ADMIN_EMAIL" "${CERTBOT_DOMAINS[@]}"; then
    printf '\nHTTPS setup did not complete. Check DNS and ports 80/443, then run certbot again.\n' >&2
  fi
else
  printf '\nHTTPS was skipped. Admin sign-in requires HTTPS in production.\n' >&2
fi

if ! curl --fail --silent --show-error http://127.0.0.1:3001/api/healthz; then
  printf '\nAPI health check failed. Inspect with: journalctl -u %s -n 100\n' "$SERVICE_NAME" >&2
  exit 1
fi

cat <<EOF

Rudrant is installed.
Site: $PUBLIC_SITE_URL
Admin: $ADMIN_EMAIL
Uploaded product photos are stored under:
  $UPLOAD_DIR

Keep backups of both /var/lib/postgresql and the uploads directory.
Do not delete the uploads directory when updating the project.
Open ports 80 and 443 in the Contabo firewall; keep 3001 and 5432 private.
EOF
