# Production deployment

Server address, login and database account are kept out of this public file:
`ACCOUNT` stands for the Hestia account name. The real values are in the GitHub
secrets and the server's own `.env`.

Tibu runs on the OKJTech Hestia VPS (Debian 12) at **https://tibu.okjtech.co.ke**, and deploys automatically on every
push to `main` (`.github/workflows/deploy.yml`) through the shared
**deploy-kit** in [Juniortambo2628/OKJT](https://github.com/Juniortambo2628/OKJT)
(`deploy-kit/README.md` explains the release layout, rollback and PM2 setup).

| Part | Where |
|---|---|
| App | `~/web/tibu.okjtech.co.ke/private/tibu/` (`current` → `releases/<…>`; `public_html` → `current/public`) |
| Central database | `ACCOUNT_tibu` (Hestia) — facilities list, control plane, onboarding, billing, consent grants |
| Facility databases | `ACCOUNT_tibu_f_<facility-id>`, created by the app when a facility is provisioned |
| Uploads | `private/tibu/shared/storage/tenant<facility-id>/` (per facility; kept across deploys) |
| Background | PM2 `tibu-queue` (queue worker) and `tibu-scheduler` (`schedule:work`, runs per-facility jobs) |
| Onboarding documents | `private/tibu/shared/storage/app/onboarding/<facility-id>/` (private; read by `ExtractDocument` on the queue) |
| OCR tools | `apt install tesseract-ocr poppler-utils` (installed 2026-10-13), plus `apt install zbar-tools` for QR codes (**to install**; without it QR reading is skipped and everything else works). Engine: `ONBOARDING_OCR_ENGINE=tesseract` (default; about 150 MB peak). PaddleOCR (`paddle`) needs 1-2 GB free, so not on the current 2 GB VPS. |

Pipeline: **test** (ESLint, Vitest, Vite build, PHPUnit on MariaDB 10.11) →
**deploy** (main only): composer + Vite build on the runner → rsync a release →
`migrate --force` (central) → `tenants:migrate --force` (every facility) →
caches → atomic switch → PHP-FPM reload → PM2 restart → verify `GET /up` = 200.

## What the VPS changes compared with cPanel

- **Facility databases are created on demand.** The app's MySQL user is
  granted rights on the facility prefix (below), so provisioning creates each
  facility's database itself. The pre-created database pool
  (`TENANT_DB_POOL`) is no longer needed; it stays available for hosts where
  the app cannot create databases.
- **Hestia does not back up databases it did not create**, so facility
  databases are backed up by `scripts/backup-databases.sh` (cron, below).
- Queue worker and scheduler run continuously under PM2 (no cron hacks).
- **No reverse proxy.** Hestia's nginx hands requests straight to PHP-FPM, so
  Laravel sees the real client IP and `https` without trusting any forwarded
  headers; `TRUSTED_PROXIES` stays unset. Set it (comma-separated IPs/CIDR
  ranges) only if a proxy such as Cloudflare is put in front later; trusting a
  proxy that isn't there lets clients fake their IP and dodge rate limits.
- Nothing else changes in the app: facilities stay at
  `https://tibu.okjtech.co.ke/f/<facility>`, the control plane at `/control`.
  (Per-facility subdomains are possible later with wildcard DNS and a wildcard
  certificate; path routing needs neither.)

## GitHub secrets (Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `VPS_HOST` / `VPS_PORT` / `VPS_USER` | the server's address, SSH port and login (same as other projects) |
| `VPS_SSH_KEY` | the shared private deploy key |
| `VPS_KNOWN_HOSTS` | output of `ssh-keyscan -p <port> <host>` |
| `PROD_ENV` | optional: the full production `.env` (template below). When it isn't set, a deploy keeps the server's own `.env` |
| `KIT_TOKEN` | only if OKJT becomes private: fine-grained PAT with read access to OKJT contents |

Deploys run only while the repository **variable** `DEPLOY_ENABLED` is `true`
(same settings page, Variables tab).

### `PROD_ENV` template

```dotenv
APP_NAME=Tibu
APP_ENV=production
APP_KEY=base64:...            # php artisan key:generate --show (once; keep it)
APP_DEBUG=false
APP_URL=https://tibu.okjtech.co.ke

LOG_CHANNEL=daily
LOG_LEVEL=warning

DB_CONNECTION=mysql
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=ACCOUNT_tibu
DB_USERNAME=ACCOUNT_tibu
DB_PASSWORD=...
TENANT_DB_PREFIX=ACCOUNT_tibu_f_

SESSION_DRIVER=database
CACHE_STORE=file
QUEUE_CONNECTION=database

MAIL_MAILER=smtp
MAIL_HOST=...
MAIL_PORT=587                 # or 465 with MAIL_SCHEME=smtps (MAIL_ENCRYPTION is not used)
MAIL_USERNAME=...
MAIL_PASSWORD=...
MAIL_FROM_ADDRESS=no-reply@okjtech.co.ke
MAIL_FROM_NAME="${APP_NAME}"

TIBU_ONBOARDING_NOTIFY=sales@okjtech.co.ke
TIBU_IDENTITY_KEY=...         # php -r "echo bin2hex(random_bytes(32));" — set once, never change
TIBU_SMS_DRIVER=africastalking
AFRICASTALKING_USERNAME=...
AFRICASTALKING_API_KEY=...
AFRICASTALKING_SENDER_ID=

TIBU_PAYMENT_TERMS_DAYS=14
TIBU_PAYMENT_INSTRUCTIONS="M-Pesa Paybill 000000, account = invoice number"
```

## First deploy (one time)

1. **Hestia**: add web domain `tibu.okjtech.co.ke`; create database
   `tibu` (Hestia names it `ACCOUNT_tibu`, user `ACCOUNT_tibu`).
2. **As root**, let that user create facility databases (prefix `ACCOUNT_tibu_f_`):
   ```bash
   mariadb -e "GRANT ALL PRIVILEGES ON \`ACCOUNT\_tibu\_f\_%\`.* TO 'ACCOUNT_tibu'@'localhost'; FLUSH PRIVILEGES;"
   ```
3. **As root**, prepare the site for the deploy-kit:
   ```bash
   curl -fsSLo /root/new-site.sh https://raw.githubusercontent.com/Juniortambo2628/OKJT/main/deploy-kit/server/new-site.sh
   bash /root/new-site.sh laravel tibu.okjtech.co.ke tibu
   ```
4. Add the GitHub secrets above, then push/merge to `main`. The deploy job must
   end with `Verification passed`.
5. **Create the first superadmin** (as the site's user):
   ```bash
   cd ~/web/tibu.okjtech.co.ke/private/tibu/current
   php artisan tibu:create-superadmin you@okjtech.co.ke --name="OKJ Admin"
   ```
6. **Cutover:** A record `tibu` → the server's IP → Hestia: SSL with
   Let's Encrypt + force HTTPS → re-run the deploy.
7. **Backups** (as the site's user): `crontab -e` and add
   ```
   15 2 * * * bash ~/web/tibu.okjtech.co.ke/private/tibu/current/scripts/backup-databases.sh >> ~/backups/tibu/backup.log 2>&1
   ```
   Dumps land in `~/backups/tibu/<timestamp>/` (14 days kept). Copy them off
   the server too — they contain patient data; keep them encrypted.

## Day to day

- **Deploy:** merge to `main`. Migrations (central and every facility) run
  automatically.
- **Billing:** `/control/billing`. Invoices are issued by `tibu:billing-run`
  (scheduled daily, 06:30 Nairobi) and emailed to each facility's billing
  contact; record payments on the facility's billing page.
- **Provision a facility:** `/control` → Provision facility, or approve a request
  from `/get-started` (`/control/requests`).
- **Logs:** `private/tibu/shared/storage/logs/`; `pm2 logs tibu-queue`.
- **Rollback (code only, as the site's user):**
  ```bash
  cd ~/web/tibu.okjtech.co.ke/private/tibu && ls releases/
  ln -sfn "$PWD/releases/<previous>" current.new && mv -Tf current.new current
  sudo -n systemctl reload php8.3-fpm && pm2 restart tibu-queue tibu-scheduler
  ```
  Migrations are not rolled back.
