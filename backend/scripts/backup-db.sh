#!/usr/bin/env bash
# Backs up the database in MONGODB_URI (from backend/.env unless already set) to
# backups/<database>-<date>.archive.gz, keeping the newest 14. Needs `mongodump`
# (MongoDB Database Tools). Atlas also has its own scheduled backups — turn those on too.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${MONGODB_URI:-}" ] && [ -f .env ]; then
  MONGODB_URI="$(grep -E '^MONGODB_URI=' .env | head -1 | cut -d= -f2-)"
fi
if [ -z "${MONGODB_URI:-}" ]; then echo "MONGODB_URI is not set" >&2; exit 1; fi
command -v mongodump >/dev/null || { echo "mongodump not found — install MongoDB Database Tools" >&2; exit 1; }
mkdir -p backups
db="$(echo "$MONGODB_URI" | sed -E 's#^mongodb(\+srv)?://[^/]+/?([^?]*).*#\2#')"
file="backups/${db:-database}-$(date +%Y%m%d-%H%M%S).archive.gz"
mongodump --uri="$MONGODB_URI" --archive="$file" --gzip --quiet
chmod 600 "$file"
echo "Backup written: $file ($(du -h "$file" | cut -f1))"
# Keep the newest 14 backups.
ls -1t backups/*.archive.gz 2>/dev/null | tail -n +15 | while read -r old; do rm -- "$old"; done
