#!/usr/bin/env bash
# Update the live site after pushing changes to GitHub.
# Runs automatically from GitHub Actions (.github/workflows/deploy.yml), or by hand on the VPS:
#   cd ~/medpoint && bash deploy/deploy.sh
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WEB_ROOT=/var/www/medpoint
cd "$APP_DIR"

# Same database name the API uses (DB_NAME in server/.env, default hospitalmanagement).
DB_NAME="$(grep -E '^DB_NAME=' server/.env 2>/dev/null | cut -d= -f2- | tr -d '\r' || true)"
DB_NAME="${DB_NAME:-hospitalmanagement}"

echo "==> Backing up the database ($DB_NAME)"
mkdir -p ~/backups
mysqldump --single-transaction "$DB_NAME" | gzip > ~/backups/pre-deploy-$(date +%F-%H%M).sql.gz
# Keep the 20 most recent pre-deploy backups.
ls -1t ~/backups/pre-deploy-*.sql.gz 2>/dev/null | tail -n +21 | xargs -r rm --

echo "==> Pulling the latest code"
git pull --ff-only

echo "==> Installing dependencies"
npm ci
npm --prefix server ci --omit=dev

echo "==> Building the frontend"
npm run build
rsync -a --delete dist/hospital-management-system/browser/ "$WEB_ROOT"/

echo "==> Restarting the API (new tables/columns are added on start)"
pm2 restart medpoint-api --update-env
sleep 3
curl -fsS http://127.0.0.1:3000/api/departments > /dev/null && echo "API is up."

echo "==> Done: https://medpointhms.com"
