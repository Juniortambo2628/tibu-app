#!/usr/bin/env bash
# ==============================================================================
# Tibu backups: every database, the uploaded files and the server's .env,
# encrypted, with an optional copy off the server. Run as the site's user.
#
#   backup.sh setup                    first time: key, first backup, nightly schedule
#   backup.sh setup-offsite            send copies to an S3-compatible bucket
#   backup.sh run                      back up now (nightly, from routes/console.php)
#   backup.sh verify                   prove the newest backup restores (weekly, same place)
#   backup.sh list                     what there is to restore
#   backup.sh fetch <backup>           download one from the off-site copy
#   backup.sh restore-db <database> [backup]
#   backup.sh restore-files <folder> [backup]
#   backup.sh restore-env <file> [backup]
#
# docs/BACKUPS.md explains each, and how to rebuild a lost server.
# Facility databases are created by the app, so Hestia's own backups miss them.
# ==============================================================================
set -Eeuo pipefail
umask 077

# Inside a release (<app>/releases/<r>/scripts) the app is found from here.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
if [[ -z "${APP_ROOT:-}" ]]; then
  APP_ROOT="$(cd "$HERE/../../.." && pwd -P)"
  [[ -f "$APP_ROOT/shared/.env" ]] || APP_ROOT="$HOME/web/tibu.okjtech.co.ke/private/tibu"
fi
SHARED="$APP_ROOT/shared"
ENV_FILE="${ENV_FILE:-$SHARED/.env}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/tibu}"
CONF_DIR="${BACKUP_CONF_DIR:-$HOME/.config/tibu-backup}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STATUS="$SHARED/storage/app/backup-status.txt"
KEY="$CONF_DIR/key"
OFFSITE_CONF="$CONF_DIR/offsite.env"
STAMP_GLOB='[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]'

say() { echo "$(date -u +%FT%TZ) $*"; }
die() { ERROR="$*"; echo "ERROR: $*" >&2; exit 1; }

# --- status, read by the control plane and tibu:backup-check -------------------
# Lines of key=value. No facility or patient detail goes in.
set_status() {
  local next; next="$(mktemp "$STATUS.XXXXXX")"
  { grep -v "^$1=" "$STATUS" 2>/dev/null || true; printf '%s=%s\n' "$1" "$(printf '%s' "$2" | tr '\n' ' ' | cut -c1-300)"; } > "$next"
  mv -f "$next" "$STATUS"
}

ERROR=""; TASK=""; WORK=""; SCRATCH=""
finish() {
  local code=$?
  trap - EXIT
  set +e
  [[ -n "$SCRATCH" ]] && sql -e "DROP DATABASE IF EXISTS \`$SCRATCH\`" 2>/dev/null
  if [[ -n "$WORK" ]]; then
    gpgconf --homedir "$WORK/gnupg" --kill all >/dev/null 2>&1
    rm -rf "$WORK"
  fi
  if [[ -n "$TASK" && -d "$(dirname "$STATUS")" ]]; then
    if [[ $code -eq 0 ]]; then
      set_status "${TASK}_error" ""
    else
      set_status "${TASK}_error" "${ERROR:-Stopped unexpectedly; see the log}"
      set_status "${TASK}_failed_at" "$(date -u +%FT%TZ)"
    fi
  fi
  exit "$code"
}
trap finish EXIT
# A deploy or restart can stop a backup: still remove the password file.
trap 'ERROR="Stopped before it finished"; exit 143' TERM INT HUP
trap 'ERROR="${ERROR:-Failed at line $LINENO}"' ERR

# --- set-up shared by every command --------------------------------------------
env_value() { { grep -E "^$1=" "$ENV_FILE" || true; } | tail -1 | cut -d= -f2- | sed -e "s/^[\"']//" -e "s/[\"'][[:space:]]*\$//"; }
quoted() { local v="${1//\\/\\\\}"; printf '"%s"' "${v//\"/\\\"}"; }

start() {
  command -v gpg >/dev/null || die "gpg is not installed (as root: apt install gnupg)"
  [[ -f "$ENV_FILE" ]] || die "$ENV_FILE not found"
  mkdir -p "$BACKUP_DIR" "$CONF_DIR"
  chmod 700 "$BACKUP_DIR" "$CONF_DIR"
  exec 9>"$CONF_DIR/lock"
  flock -n 9 || { TASK=""; die "another backup, check or restore is running"; }

  WORK="$(mktemp -d)"; mkdir "$WORK/gnupg"
  CENTRAL_DB="$(env_value DB_DATABASE)"; PREFIX="$(env_value TENANT_DB_PREFIX)"
  [[ -n "$CENTRAL_DB" && -n "$PREFIX" ]] || die "DB_DATABASE and TENANT_DB_PREFIX must be set in the .env"

  # Credentials go in a private file, never on the command line (ps shows it).
  local host port
  host="$(env_value DB_HOST)"; port="$(env_value DB_PORT)"
  printf '[client]\nhost=%s\nport=%s\nuser=%s\npassword=%s\ndefault-character-set=utf8mb4\n' \
    "$(quoted "${host:-127.0.0.1}")" "${port:-3306}" "$(quoted "$(env_value DB_USERNAME)")" "$(quoted "$(env_value DB_PASSWORD)")" > "$WORK/my.cnf"
  # Newer clients refuse a server without TLS. On this machine there is no
  # network to protect; for any other host their default stands.
  case "${host:-127.0.0.1}" in localhost|127.0.0.1|::1) echo loose-skip-ssl >> "$WORK/my.cnf" ;; esac
  MYSQL="$(command -v mariadb || command -v mysql)" || die "no MariaDB client found"
  DUMP="$(command -v mariadb-dump || command -v mysqldump)" || die "no mariadb-dump found"

  if [[ ! -s "$KEY" ]]; then
    [[ "${1:-}" == new-key ]] || die "the backup key ($KEY) is missing: put it back from your password manager"
    openssl rand -hex 32 > "$KEY.new"; chmod 600 "$KEY.new"; mv "$KEY.new" "$KEY"
    set_status key_saved no
  fi
}

sql() { "$MYSQL" --defaults-extra-file="$WORK/my.cnf" -N -B "$@"; }
dump() { "$DUMP" --defaults-extra-file="$WORK/my.cnf" --single-transaction --quick --routines --triggers --hex-blob --skip-dump-date "$1"; }
GPG=(--batch --quiet --no-tty --yes --pinentry-mode loopback)
encrypt() { gpg "${GPG[@]}" --homedir "$WORK/gnupg" --passphrase-file "$KEY" --symmetric --cipher-algo AES256 --compress-algo none -o "$1"; }
decrypt() { gpg "${GPG[@]}" --homedir "$WORK/gnupg" --passphrase-file "$KEY" --decrypt "$1" 2>"$WORK/gpg.log" || { cat "$WORK/gpg.log" >&2; return 1; }; }

offsite_ready() { [[ -s "$OFFSITE_CONF" ]]; }
load_offsite() {
  command -v rclone >/dev/null || die "rclone is not installed (as root: apt install rclone)"
  set -a
  # shellcheck disable=SC1090
  . "$OFFSITE_CONF"
  set +a
  [[ -n "${OFFSITE_PATH:-}" ]] || die "OFFSITE_PATH is missing in $OFFSITE_CONF"
  export RCLONE_CONFIG=/dev/null
}
remote() { rclone --log-level ERROR --retries 3 --retries-sleep 10s --low-level-retries 3 --contimeout 20s --timeout 2m "$@"; }

databases() {
  local like by_name by_record
  like="$(printf '%s' "$PREFIX" | sed 's/_/\\\\_/g')%"
  by_name="$(sql -e "SHOW DATABASES LIKE '$like'")" || return 1
  # Facilities on a database of another name (a pre-made pool) count too.
  by_record="$(sql "$CENTRAL_DB" -e "SELECT database_name FROM tenants WHERE database_name IS NOT NULL AND database_name <> ''")" || return 1
  printf '%s\n%s\n' "$by_name" "$by_record" | sort -u | { grep -vxF -e "$CENTRAL_DB" -e "$(scratch_name)" -e '' || true; }
}
scratch_name() { printf '%szz_backup_check' "$PREFIX"; }

newest() { find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name "$STAMP_GLOB" -exec test -f '{}/SHA256SUMS' \; -print | sort | tail -1; }
chosen() {
  local dir
  if [[ -n "${1:-}" ]]; then dir="$BACKUP_DIR/$1"; else dir="$(newest)"; fi
  [[ -n "$dir" && -f "$dir/SHA256SUMS" ]] || die "no such backup here (see: backup.sh list, or fetch it)"
  (cd "$dir" && sha256sum --quiet -c SHA256SUMS) >&2 || die "$(basename "$dir") is damaged: its checksums don't match"
  printf '%s' "$dir"
}

# --- run ------------------------------------------------------------------------
cmd_run() {
  TASK=backup; start new-key
  local stamp part dest db size free count=0 names
  stamp="$(date -u +%Y%m%d-%H%M%S)"; dest="$BACKUP_DIR/$stamp"
  find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '*.partial' -exec rm -rf {} +

  size=0; [[ -n "$(newest)" ]] && size="$(du -sk "$(newest)" | cut -f1)"
  free="$(df -Pk "$BACKUP_DIR" | awk 'NR==2 {print $4}')"
  (( free > size * 2 + 102400 )) || die "not enough free disk space for a backup"

  part="$dest.partial"; mkdir -p "$part"
  names="$(databases)" || die "could not list the databases"
  while IFS= read -r db; do
    [[ -n "$db" ]] || continue
    dump "$db" | gzip | encrypt "$part/$db.sql.gz.gpg" || die "could not back up a database"
    count=$((count + 1))
  done <<< "$CENTRAL_DB"$'\n'"$names"

  # Uploads: the central ones, and each facility's own.
  local folders=()
  while IFS= read -r db; do folders+=("$db"); done < <(cd "$SHARED/storage" && find . -mindepth 1 -maxdepth 2 -type d \( -path ./app -o -path './tenant*/app' \) | sort)
  # tar's exit code 1 means a file changed while it was read; the rest is fine.
  { tar -C "$SHARED/storage" --exclude='./app/backup-status.txt*' -cf - "${folders[@]}" || [[ $? -eq 1 ]]; } \
    | gzip | encrypt "$part/files.tar.gz.gpg" || die "could not back up the uploaded files"
  # Its APP_KEY opens the encrypted columns: without it a restore is incomplete.
  encrypt "$part/env.gpg" < "$ENV_FILE" || die "could not back up the .env"

  (cd "$part" && sha256sum -- *.gpg > SHA256SUMS)
  mv "$part" "$dest"
  set_status backup_at "$(date -u +%FT%TZ)"
  set_status databases "$count"
  set_status size_kb "$(du -sk "$dest" | cut -f1)"
  say "backed up $count database(s), uploads and settings to $dest"

  # Only after a good backup, so failures never use up the old ones.
  local cutoff old; cutoff="$(date -u -d "-$KEEP_DAYS days" +%Y%m%d-%H%M%S)"
  for old in "$BACKUP_DIR"/$STAMP_GLOB*; do
    [[ -d "$old" && "$(basename "$old")" < "$cutoff" ]] && rm -rf "$old"
  done

  if offsite_ready; then
    TASK=offsite
    load_offsite
    remote copy --immutable "$dest" "$OFFSITE_PATH/$stamp" || die "could not copy the backup off the server"
    remote check --one-way "$dest" "$OFFSITE_PATH/$stamp" || die "the off-site copy differs from the backup"
    set_status offsite_at "$(date -u +%FT%TZ)"
    say "copied off the server"
    set_status backup_error ""
  fi
}

# --- verify ---------------------------------------------------------------------
# Content only: comments name the database and server.
content() { grep -av '^--' | sha256sum; }

cmd_verify() {
  TASK=verify; start
  local dir stamp file db want got count=0
  if offsite_ready; then
    # The copy that has to work when this server is gone.
    load_offsite
    stamp="$(remote lsf --dirs-only "$OFFSITE_PATH" | tr -d / | grep -E '^[0-9]{8}-[0-9]{6}$' | sort | tail -1)" || die "no off-site backup found"
    dir="$WORK/offsite"
    remote copy "$OFFSITE_PATH/$stamp" "$dir" || die "could not download the off-site backup"
    (cd "$dir" && sha256sum --quiet -c SHA256SUMS) || die "the off-site backup is damaged"
  else
    dir="$(chosen)"; stamp="$(basename "$dir")"
  fi

  SCRATCH="$(scratch_name)"
  for file in "$dir"/*.sql.gz.gpg; do
    db="$(basename "$file" .sql.gz.gpg)"
    sql -e "DROP DATABASE IF EXISTS \`$SCRATCH\`; CREATE DATABASE \`$SCRATCH\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
    decrypt "$file" | gunzip | sql "$SCRATCH" || die "a database in backup $stamp does not restore"
    [[ "$(sql -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '$SCRATCH'")" -gt 0 ]] || die "a database in backup $stamp is empty"
    want="$(decrypt "$file" | gunzip | content)"
    got="$(dump "$SCRATCH" | content)"
    [[ "$want" == "$got" ]] || die "a database in backup $stamp restores differently from what was saved"
    count=$((count + 1))
  done
  decrypt "$dir/files.tar.gz.gpg" | tar -tzf - > /dev/null || die "the uploaded files in backup $stamp can't be read"
  decrypt "$dir/env.gpg" | grep -q '^APP_KEY=.' || die "the settings in backup $stamp have no APP_KEY"

  set_status verified_at "$(date -u +%FT%TZ)"
  say "backup $stamp restores: $count database(s), uploads and settings$(offsite_ready && echo ', from the off-site copy' || true)"
}

# --- restore --------------------------------------------------------------------
cmd_restore_db() {
  local db="${1:?database name}" dir answer safety
  [[ "$db" =~ ^[A-Za-z0-9_-]+$ ]] || die "not a database name: $db"
  start
  dir="$(chosen "${2:-}")"
  [[ -f "$dir/$db.sql.gz.gpg" ]] || die "$db is not in backup $(basename "$dir")"
  decrypt "$dir/$db.sql.gz.gpg" | gunzip > /dev/null || die "this backup of $db can't be read; nothing was changed"

  echo "This replaces everything in $db with backup $(basename "$dir")."
  echo "Work saved since then is lost from it. Type the database name to go on:"
  read -r answer; [[ "$answer" == "$db" ]] || die "not confirmed; nothing was changed"

  if [[ -n "$(sql -e "SELECT table_name FROM information_schema.tables WHERE table_schema = '$db' LIMIT 1")" ]]; then
    safety="$BACKUP_DIR/$(date -u +%Y%m%d-%H%M%S)-before-restore"; mkdir -p "$safety"
    dump "$db" | gzip | encrypt "$safety/$db.sql.gz.gpg" || die "could not save the current $db first; nothing was changed"
    (cd "$safety" && sha256sum -- *.gpg > SHA256SUMS)
    echo "The current $db is kept in backup $(basename "$safety")."
  fi
  sql -e "DROP DATABASE IF EXISTS \`$db\`; CREATE DATABASE \`$db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  decrypt "$dir/$db.sql.gz.gpg" | gunzip | sql "$db" || die "the restore of $db stopped part-way${safety:+; go back with: backup.sh restore-db $db $(basename "$safety")}"
  say "restored $db from $(basename "$dir")"
}

cmd_restore_files() {
  local to="${1:?folder to put the files in}" dir
  start
  dir="$(chosen "${2:-}")"
  mkdir -p "$to"
  [[ -z "$(ls -A "$to")" ]] || die "$to is not empty; choose a new folder"
  decrypt "$dir/files.tar.gz.gpg" | tar -xzf - -C "$to" || die "could not unpack the files"
  say "files from $(basename "$dir") are in $to (they belong in $SHARED/storage)"
}

cmd_restore_env() {
  local to="${1:?file to write}" dir
  [[ ! -e "$to" ]] || die "$to exists already"
  # On a new server there is no .env yet, so this needs only the key.
  [[ -s "$KEY" ]] || die "put the backup key in $KEY first"
  WORK="$(mktemp -d)"; mkdir "$WORK/gnupg"
  dir="$(chosen "${2:-}")"
  decrypt "$dir/env.gpg" > "$to" || { rm -f "$to"; die "could not read the settings"; }
  say "wrote $to"
}

cmd_list() {
  echo "On this server ($BACKUP_DIR):"
  find "$BACKUP_DIR" -mindepth 2 -maxdepth 2 -name SHA256SUMS -printf '  %h\n' 2>/dev/null | sed "s|$BACKUP_DIR/||" | sort
  if offsite_ready; then load_offsite; echo "Off the server:"; remote lsf --dirs-only "$OFFSITE_PATH" | tr -d / | sort | sed 's/^/  /'; else echo "No off-site copy is set up."; fi
}

cmd_fetch() {
  local stamp="${1:?backup name, from: backup.sh list}"
  [[ "$stamp" =~ ^[0-9]{8}-[0-9]{6}$ ]] || die "not a backup name: $stamp"
  offsite_ready || die "no off-site copy is set up"
  load_offsite; mkdir -p "$BACKUP_DIR"
  remote copy "$OFFSITE_PATH/$stamp" "$BACKUP_DIR/$stamp" || die "could not download $stamp"
  chosen "$stamp" > /dev/null
  say "downloaded $stamp"
}

# --- set-up ---------------------------------------------------------------------
cmd_setup() {
  start new-key
  local typed key; key="$(cat "$KEY")"
  cat <<TXT

This key opens every backup. If the server is lost and you don't have the key,
the backups can't be opened by anyone. Save it in your password manager now.
Don't send it to anyone or paste it into a chat.

  $key

TXT
  read -r -p "Once it is saved, type its last 6 characters: " typed
  [[ "$typed" == "${key: -6}" ]] || die "that doesn't match; run setup again"
  set_status key_saved yes

  # Tibu's scheduler runs both from now on (routes/console.php). The crontab
  # line of the older script would only back up twice.
  if crontab -l 2>/dev/null | grep -q 'scripts/backup-databases\.sh'; then
    crontab -l | { grep -v 'scripts/backup-databases\.sh' || true; } | crontab -
    echo "Removed the old backup line from the crontab."
  fi
  echo "Backups will run every night, and a restore check every week."

  flock -u 9; exec 9>&-
  rm -rf "$WORK"; WORK=""
  bash "${BASH_SOURCE[0]}" run
  bash "${BASH_SOURCE[0]}" verify
  offsite_ready || echo "Next, so that losing the server doesn't lose the backups: backup.sh setup-offsite"
}

cmd_setup_offsite() {
  command -v rclone >/dev/null || die "rclone is not installed (as root: apt install rclone)"
  grep -qx 'key_saved=yes' "$STATUS" 2>/dev/null || die "run backup.sh setup first, to save the key"
  mkdir -p "$CONF_DIR"; chmod 700 "$CONF_DIR"
  local endpoint region bucket id secret new="$OFFSITE_CONF.new"
  echo "An S3-compatible bucket: Cloudflare R2, Backblaze B2, Wasabi, Amazon S3 and others."
  read -r -p "Endpoint (https://...): " endpoint
  read -r -p "Region (auto if you were not given one): " region
  read -r -p "Bucket name: " bucket
  read -r -p "Access key ID: " id
  read -r -s -p "Secret access key (not shown): " secret; echo
  [[ "$endpoint" == https://* && -n "$bucket" && -n "$id" && -n "$secret" ]] || die "endpoint, bucket and both keys are needed"
  {
    printf 'OFFSITE_PATH=%q\n' "tibu:$bucket/tibu"
    printf 'RCLONE_CONFIG_TIBU_TYPE=s3\nRCLONE_CONFIG_TIBU_PROVIDER=Other\nRCLONE_CONFIG_TIBU_NO_CHECK_BUCKET=true\n'
    printf 'RCLONE_CONFIG_TIBU_ENDPOINT=%q\nRCLONE_CONFIG_TIBU_REGION=%q\n' "$endpoint" "${region:-auto}"
    printf 'RCLONE_CONFIG_TIBU_ACCESS_KEY_ID=%q\nRCLONE_CONFIG_TIBU_SECRET_ACCESS_KEY=%q\n' "$id" "$secret"
  } > "$new"
  OFFSITE_CONF="$new"; load_offsite
  remote lsf "$OFFSITE_PATH" > /dev/null || { rm -f "$new"; die "could not open the bucket; check the details and try again"; }
  mv "$new" "$CONF_DIR/offsite.env"
  echo "The bucket opens. Backing up to it now."
  bash "${BASH_SOURCE[0]}" run
  bash "${BASH_SOURCE[0]}" verify
}

case "${1:-}" in
  run) cmd_run ;;
  verify) cmd_verify ;;
  setup) cmd_setup ;;
  setup-offsite) cmd_setup_offsite ;;
  list) cmd_list ;;
  fetch) cmd_fetch "${2:-}" ;;
  restore-db) cmd_restore_db "${2:-}" "${3:-}" ;;
  restore-files) cmd_restore_files "${2:-}" "${3:-}" ;;
  restore-env) cmd_restore_env "${2:-}" "${3:-}" ;;
  *) sed -n '2,20p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
