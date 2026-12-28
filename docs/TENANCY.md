# Tibu multi-tenancy

Tibu is **database-per-tenant**: one central (landlord) database for the
platform, and one isolated database per facility. Built on
[`stancl/tenancy`](https://tenancyforlaravel.com) v3.

## How it's wired

| Piece | Location |
| --- | --- |
| Tenant (facility) model | `app/Models/Tenant.php` |
| Tenancy event pipeline | `app/Providers/TenancyServiceProvider.php` |
| Config | `config/tenancy.php` |
| Central migrations | `database/migrations/*.php` |
| Tenant (clinical) migrations | `database/migrations/tenant/*.php` |
| Provision command | `app/Console/Commands/ProvisionFacility.php` |

**Central database** holds only: `tenants`, `domains`, `cache`, `jobs`. A
facility is a row in `tenants` (with `name`, `tier`, `status`, `database_name`).

**Tenant database** holds the entire clinical application — `users`, `patients`,
`consultations`, Spatie `permissions`/`roles`, and everything else. No facility
can see another facility's data; the isolation is a separate database, not a
`WHERE facility_id = ?` clause.

## Local development (SQLite)

Local dev uses SQLite, so each tenant becomes its own file
(`database/tenant<id>`), which models database-per-tenant exactly.

```bash
# 1. Central database + its tables
php artisan migrate

# 2. Provision a facility: creates its DB, migrates it, seeds baseline data
php artisan tibu:provision-facility "Demo Health Centre" --tier=3 --seed

# Run an artisan command inside every tenant:
php artisan tenants:migrate
php artisan tenants:seed
```

Tenant SQLite files and `database/*.sqlite` are gitignored.

## Production (VPS, MariaDB)

- The central DB is an ordinary MySQL/MariaDB database (`DB_CONNECTION=mysql`).
- Facility databases are named `TENANT_DB_PREFIX` + facility id
  (`ACCOUNT_tibu_f_<id>` on the VPS) and created on demand: the app's DB user is
  granted rights on that prefix. Setup, backups and the deploy pipeline (which
  runs `migrate --force` then `tenants:migrate --force`) are in
  [`DEPLOYMENT.md`](DEPLOYMENT.md).
- **Optional database pool.** On hosts where the app user cannot run
  `CREATE DATABASE` (shared hosting), pre-create empty databases and list them
  in `TENANT_DB_POOL`; provisioning claims the next free one instead.

### Database pool commands

```bash
# See which pool databases are free / which facility holds each
php artisan tibu:db-pool-status

# Provision against the pool (claims the next free DB automatically)
php artisan tibu:provision-facility "Kisumu Community Health Centre" --tier=3 --seed
```

When `TENANT_DB_POOL` is unset (the VPS and local default), the pool is
disabled and databases are created on the fly.

**How it works** (`app/Services/TenantDatabasePool.php`,
`app/Listeners/AssignTenantDatabaseFromPool.php`,
`app/Jobs/EnsureTenantDatabase.php`):

- On create, the listener claims a free pool DB and points the tenant at it.
- `EnsureTenantDatabase` creates the DB only if missing, so pool DBs (which
  already exist) are migrated into without a forbidden `CREATE DATABASE`.
- On delete, `ReleaseOrResetTenantDatabase` drops all tables in a pool DB so it
  returns to the pool empty and reusable — it never drops the database itself.
  No facility's data survives into the next facility that reuses the slot.

## Baseline seeders

`tibu:provision-facility --seed` runs `DatabaseSeeder` inside the new tenant:
admin user, Spatie roles, role→permission map, CMS settings, service tabs, blog.
Provisioning then replaces the seeded `admin`/`password` with a generated
password, shown once.

## Control plane (superadmin)

The superadmin control plane is a React (Inertia) area at **`/control`**, built
from the same components and dashboard frame as the facility app (see
[FRONTEND.md](FRONTEND.md)),
on the central domain, authenticated against the central database via a separate
`central` guard — never a facility's tenant DB. The clinical HMS owns `/admin`,
so the control plane deliberately uses `/control`.

```bash
# Create the first superadmin (generates a password if --password is omitted)
php artisan tibu:create-superadmin admin@okjtech.co.ke --name="OKJ Admin"
```

From `/control` a superadmin can: list facilities with network stats + pool
status, provision a facility (which shows the generated admin login once),
suspend/activate a facility, and offboard one (which resets its database and
returns it to the pool). Files: `app/Models/CentralUser.php`,
`app/Http/Controllers/Admin/*`, `app/Http/Middleware/EnsureCentralAuthenticated.php`,
`routes/admin.php`, `resources/js/Pages/Control/*`, `resources/js/Layouts/ControlLayout.jsx`.

## Facility billing

Prices vary widely between facilities, so each facility has **its own price**
(`facility_subscriptions`: amount, currency, monthly / quarterly / annual
cycle, discount, billing email). Plans (`billing_plans`) are only templates
that pre-fill a facility's price. All central tables; money in minor units.

- `tibu:billing-run` (daily, 06:30 Nairobi) issues every invoice that has come
  due — catching up missed cycles, never invoicing a period twice — and emails
  it to the facility's billing contact (`TIBU_PAYMENT_INSTRUCTIONS` printed on
  it). Due date = issue date + `TIBU_PAYMENT_TERMS_DAYS` (14).
- Payments (M-Pesa, bank, cash, card) are recorded against an invoice; it is
  marked paid once fully covered. Invoices can be voided; "Issue next invoice
  now" bills the next cycle early.
- **Auto-suspend is off by default.** Per facility, it can suspend access once
  an invoice is unpaid for the grace period after its due date; access returns
  automatically when nothing is past due.
- Control plane: `/control/billing` (monthly recurring revenue, outstanding,
  overdue, plan templates, facilities without a price) and
  `/control/facilities/{id}/billing`.

## Onboarding funnel (Get Started)

Facilities ask to join at **`/get-started`** on the central domain (linked
from the home page). A request is stored in the central `facility_requests`
table — contact details only, never patient data — and lands in the
control-plane queue at **`/control/requests`** (the header shows how many are
waiting).

- **Submitting:** the applicant is emailed a confirmation; every superadmin,
  plus any address in `TIBU_ONBOARDING_NOTIFY`, is emailed a link to review it.
  The form has a honeypot, is rate-limited to 5 submissions per IP per hour,
  and a re-submission for the same facility and email while one is waiting is
  not stored twice.
- **Approving** provisions the facility (the same `FacilityProvisioner` as
  manual provisioning) with the applicant's email as its admin login. The
  generated password is shown once to the superadmin, never emailed; the
  applicant is emailed the sign-in link and can set their own password with
  "Forgot password". A request is claimed atomically, so it can never be
  provisioned twice; if provisioning fails (e.g. the pool is full) it returns
  to the queue.
- **Declining** needs a reason, kept on record (not sent to the applicant).

Files: `app/Http/Controllers/GetStartedController.php`,
`app/Http/Controllers/Admin/FacilityRequestController.php`,
`app/Models/FacilityRequest.php`, `app/Mail/Onboarding/*`,
`resources/views/central/*`, `resources/js/Pages/Control/Requests/*`.

## Cross-facility record exchange (Phase 5)

A clinician can see a patient's clinical summary from other Tibu facilities,
with the patient's consent, from the patient page → **Records from other
facilities** (`/f/{tenant}/patients/{id}/shared-records`; doctors, nurses and
admins only).

1. **Identity.** Facilities record the patient's national ID, birth
   certificate, passport or alien ID (`patients.national_id_type`,
   `national_id`, stored normalised; unique per facility). The central
   `patient_identities` table holds only an HMAC-SHA256 hash of it (keyed by
   `TIBU_IDENTITY_KEY`) plus which facility holds which local patient — no
   names, numbers or clinical data. It is kept in step when a patient is
   saved or deleted.
2. **Consent.** The clinician gives a reason and requests access. Tibu finds
   the hash at other active facilities, confirms the **date of birth matches**
   at each, and texts a 6-digit code to the phone number **those facilities
   hold** (never one the requester types). The patient reads it out; it is
   valid for 10 minutes, with 5 attempts, and at most 3 codes per patient per
   hour. Only a hash of the code is stored (`record_access_grants`).
3. **Access.** For 24 hours (`TIBU_CONSENT_ACCESS_HOURS`), read-only: each
   source facility's summary is built in its own database as a **FHIR R4
   Bundle** — Patient, Organization, AllergyIntolerance, Condition (long-term
   and visit diagnoses), Encounter, MedicationRequest (last 6 months),
   Observation (lab results, vital signs with LOINC codes) — covering the last
   24 months. Consultation notes, histories, examinations and attachments
   never leave the facility. Every viewing is logged (`record_access_logs`).
   The clinician can end access early.

**Setup:** set `TIBU_IDENTITY_KEY` once (`php -r "echo bin2hex(random_bytes(32));"`)
and never change it; if it ever changes, run `php artisan tibu:reindex-identities`.
SMS uses `TIBU_SMS_DRIVER=log` (development) or `africastalking`
(`AFRICASTALKING_USERNAME`, `AFRICASTALKING_API_KEY`, optional
`AFRICASTALKING_SENDER_ID`; username `sandbox` for testing). Existing patients
join the index once their ID is added (or run the reindex command).

Files: `app/Interop/*` (`RecordExchange`, `Fhir/PatientSummary`,
`NationalId`, `IdentityIndex`, `Sms/*`), `app/Http/Controllers/SharedRecordsController.php`,
`resources/js/Pages/Patients/SharedRecords.jsx`.

## HTTP tenant identification (web runtime)

A web request is routed to the right facility by **path**, on the shared
central domain: `/f/{tenant}/...` where `{tenant}` is the facility slug (its
id). `InitializeTenancyByPath` switches the database connection to that
facility for the request. Tenant routes live in `routes/tenant.php`.

- We do **not** use `PreventAccessFromCentralDomains` — that is for
  domain/subdomain identification and would 404 these routes on the shared
  domain. Separation is by the `/f/{tenant}` path prefix.
- The tenant id doubles as the URL slug; `FacilityProvisioner` derives a
  unique slug from the facility name.
- `EnsureTenantNotSuspended` blocks a suspended facility at the door (503), so
  the control plane's **suspend** action now actually closes access.
- An unknown facility slug returns 404 (mapped in `bootstrap/app.php`).

Verified over HTTP: each `/f/{slug}/whoami` (a diagnostic route registered only in
local/testing environments) resolves to that facility's own
database (isolation), unknown slugs 404, suspended facilities 503, and the
central routes (`/`, `/control`) are unaffected.

## The clinical HMS per facility

The whole clinical app is mounted per facility: `routes/tenant.php` loads
`routes/web.php` (which requires `routes/auth.php`) under `/f/{tenant}` and
`routes/api.php` under `/f/{tenant}/api`. `routes/central.php` now serves only
the platform: the home page (with a "go to your facility" box at `/go`), the
Get Started funnel, plus `/control` and `/up`.

**URLs.** Route names are unchanged. `App\Tenancy\TenantUrlBootstrapper` sets
the `{tenant}` URL default when a facility is initialised, so `route('...')`
resolves inside the facility in PHP — and in React, because Ziggy's config
carries Laravel's URL defaults. It also applies in queued jobs and
`tenants:run` (e.g. links in emails). Outside a facility, generating a facility
URL throws instead of silently pointing at the platform.

- In React, prefer `route('name')`. For path literals (nav config,
  breadcrumbs, search endpoints) use `facilityUrl('/patients')` from
  `resources/js/Utils/facilityUrl.js`.
- Never hardcode `/something` for a facility page in PHP either — use
  `route()`.

**Sessions.** All facilities share one domain, so each facility gets its own
session cookie name and the cookie path `/f/{tenant}`: a browser never sends one
facility's session to another. (Verified in a real browser: signed in to one
facility, the other still asks for its own sign-in.)

**Files.** Uploads are isolated per facility on disk
(`FilesystemTenancyBootstrapper`) and served at `/f/{tenant}/files/{path}` by
`TenantFileController`. Website imagery (`blogs/`, `cms/`, `insurances/`) is
public; everything else (avatars, payment receipts, clinical attachments)
requires a signed-in user of that facility. Use `tenantFileUrl()` /
`resolvePublicImageUrl()` in React. `asset()` stays global so Vite works.

**Scheduler.** Clinical commands run per facility:
`tenants:run app:send-appointment-reminders` (suspended facilities are skipped).

## Testing

The suite runs against MySQL (see `phpunit.xml`). `tests/TestCase.php` makes
every database-backed test run inside a `test-facility` context:

- the test database is migrated with both central and facility schemas;
- tenancy is initialised (URLs, files, sessions) without switching databases,
  so `RefreshDatabase` transactions still isolate tests;
- facility-relative paths in requests, `from()` and redirect assertions
  (`$this->get('/patients')`, `->assertRedirect('/login')`) are mapped to
  `/f/test-facility/...`, so tests read as the facility sees its own app.

`tests/Feature/Tenancy/FacilityIsolationTest.php` provisions **real** facility
databases and checks database isolation, file isolation and privacy,
suspension, unknown facilities, URL scoping and per-facility session cookies.
Set `protected bool $tenancy = false;` for tests that must run centrally.

## Known open items

- **Google sign-in.** The OAuth callback is now per facility
  (`/f/{tenant}/auth/google/callback`), and Google only accepts pre-registered
  redirect URIs. Before enabling Google sign-in for real facilities, move to a
  single central callback that routes back to the facility (e.g. via the OAuth
  `state`).
- **Real-time.** There are no live updates: the unused Echo and Reverb code was
  removed. If they are added, mount broadcasting auth under `/f/{tenant}`, put
  the facility in the channel name (user ids repeat between facilities) and
  compare `user_id`.
- **Cache scoping.** `CacheTenancyBootstrapper` is disabled (it needs a
  taggable store; production uses the file driver). Until a Redis store or a
  prefix-based bootstrapper is added, avoid caching tenant-specific data under
  shared keys.
