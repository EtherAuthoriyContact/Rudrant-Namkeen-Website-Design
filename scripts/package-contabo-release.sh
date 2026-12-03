#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="${ROOT_DIR}/generated-artifacts"
OUTPUT="${OUTPUT_DIR}/rudrant-contabo-release.tar.gz"

SENSITIVE_ENV_FILE="$(find "$ROOT_DIR" \
  -type d \( -name node_modules -o -name .git -o -name generated-artifacts \
    -o -name .local -o -name .agents -o -name attached_assets \) -prune -o \
  -type f -name '.env*' ! -name '.env.example' -print -quit)"
if [[ -n "$SENSITIVE_ENV_FILE" ]]; then
  printf 'Refusing to package the workspace while this environment file exists: %s\n' \
    "${SENSITIVE_ENV_FILE#"$ROOT_DIR"/}" >&2
  exit 1
fi

mkdir -p "$OUTPUT_DIR"
tar -czf "$OUTPUT" \
  --exclude='./.git' \
  --exclude='./.local' \
  --exclude='./.agents' \
  --exclude='./.cache' \
  --exclude='./.replit' \
  --exclude='./.replitignore' \
  --exclude='./replit.md' \
  --exclude='./node_modules' \
  --exclude='*/node_modules' \
  --exclude='*.tsbuildinfo' \
  --exclude='./attached_assets' \
  --exclude='./generated-artifacts' \
  --exclude='./artifacts/mockup-sandbox' \
  --exclude='*/.replit-artifact' \
  --exclude='./artifacts/*/dist' \
  --exclude='./.env' \
  --exclude='*/.env' \
  -C "$ROOT_DIR" .

printf 'Created release archive: %s\n' "$OUTPUT"
du -h "$OUTPUT"
