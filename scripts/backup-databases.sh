#!/usr/bin/env bash
# ==============================================================================
# Tibu — back up the central database and every facility database.
#
# Facility databases are created by the app (not by Hestia), so Hestia's own
# backups do NOT include them. Run this nightly from the Hestia user's crontab:
#
#   15 2 * * * bash ~/web/tibu.okjtech.co.ke/private/tibu/current/scripts/backup-databases.sh >> ~/backups/tibu/backup.log 2>&1
#
# Reads DB credentials from the live .env. Writes gzipped dumps to
# $BACKUP_DIR/<UTC timestamp>/ and keeps $KEEP_DAYS days.
# ==============================================================================
set -euo pipefail

APP_ROOT="${APP_ROOT:-$HOME/web/tibu.okjtech.co.ke/private/tibu}"
ENV_FILE="${ENV_FILE:-$APP_ROOT/shared/.env}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/tibu}"
KEEP_DAYS="${KEEP_DAYS:-14}"

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }

DB_HOST="$(env_value DB_HOST)"; DB_PORT="$(env_value DB_PORT)"
DB_USER="$(env_value DB_USERNAME)"; DB_PASS="$(env_value DB_PASSWORD)"
CENTRAL_DB="$(env_value DB_DATABASE)"; PREFIX="$(env_value TENANT_DB_PREFIX)"
[[ -n "$CENTRAL_DB" && -n "$PREFIX" ]] || { echo "DB_DATABASE and TENANT_DB_PREFIX must be set in $ENV_FILE"; exit 1; }

# Credentials go in a private temp file, never on the command line (ps).
CNF="$(mktemp)"; trap 'rm -f "$CNF"' EXIT; chmod 600 "$CNF"
printf '[client]\nhost=%s\nport=%s\nuser=%s\npassword=%s\n' "${DB_HOST:-127.0.0.1}" "${DB_PORT:-3306}" "$DB_USER" "$DB_PASS" > "$CNF"

DEST="$BACKUP_DIR/$(date -u +%Y%m%d-%H%M%S)"; umask 077; mkdir -p "$DEST"

LIKE="$(printf '%s' "$PREFIX" | sed 's/_/\\\\_/g')%"
mapfile -t DATABASES < <(mysql --defaults-extra-file="$CNF" -N -e "SHOW DATABASES LIKE '$LIKE'")
DATABASES=("$CENTRAL_DB" "${DATABASES[@]}")

for db in "${DATABASES[@]}"; do
  mysqldump --defaults-extra-file="$CNF" --single-transaction --quick --routines --triggers "$db" | gzip > "$DEST/$db.sql.gz"
done

echo "$(date -u +%FT%TZ) backed up ${#DATABASES[@]} database(s) to $DEST"
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +
