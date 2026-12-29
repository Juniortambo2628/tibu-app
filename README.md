# Tibu

**Multi-tenant hospital management platform — and the substrate for cross-facility health-record interoperability.**

Tibu is a HealthTech product by [OKJTech](https://okjtech.co.ke). Each healthcare
facility runs the same standardised clinical system; as the network of facilities
grows, that shared schema becomes the foundation for a patient's history to follow
them across facility tiers (national hospitals → sub-county → community health
centres).

> **Status:** Product foundation. The clinical application is mature (patient
> registration, appointments, consultations, prescriptions, lab, pharmacy,
> radiology, billing, telehealth). Multi-tenancy, the superadmin control plane
> and the public onboarding funnel (`/get-started`) are in place, and facilities
> can share a patient's clinical summary with the patient's consent (SMS code,
> FHIR R4).

---

## Architecture

Tibu uses a **database-per-tenant** model:

- **Central (landlord) database** — the registry of facilities, the superadmin
  control plane, subscriptions/billing, and the public "Get Started" funnel.
- **One database per facility (tenant)** — the full clinical application, fully
  isolated. Hard isolation matters for patient health information (PHI) and for
  Kenya's Data Protection Act.

Onboarding a facility = provision a tenant: claim a database, migrate it, seed it.
Cross-facility record sharing is a later, consent-based layer that reads across
tenant databases — the network has to exist first.

### Why database-per-tenant (not row-level `facility_id`)
The clinical codebase was built single-tenant (it assumes it owns its database).
Database-per-tenant preserves that assumption, so the clinical code barely changes,
and it gives each facility hard data isolation instead of relying on a query scope
being applied correctly everywhere.

## Tech stack

- **Backend:** Laravel 12 (PHP 8.2+)
- **Frontend:** React + Inertia.js
- **Auth/roles:** Laravel Sanctum + Spatie Permission
- **E2E:** Playwright
- **Hosting:** OKJTech VPS (Debian 12 + Hestia) at tibu.okjtech.co.ke — each
  facility's database is created on demand; deployed by the shared deploy-kit.

Frontend conventions (persistent layouts, Turbo Drive, the logo): [docs/FRONTEND.md](docs/FRONTEND.md).

## Local development

```bash
cp .env.example .env
composer install
npm install
php artisan key:generate
php artisan migrate                       # central (platform) database
php artisan tibu:create-superadmin you@example.com
php artisan tibu:provision-facility "Demo Clinic" --seed   # prints the facility admin login
npm run dev
php artisan serve
```

Then open `http://127.0.0.1:8000/f/demo-clinic/login` (each facility lives at
`/f/{facility}/...`) or the control plane at `/control`. See
[`docs/TENANCY.md`](docs/TENANCY.md) for how multi-tenancy works.

## Testing

```bash
php artisan test        # PHPUnit (MySQL, see phpunit.xml)
npx playwright test     # E2E
```

E2E runs against a demo facility at `APP_URL/f/$E2E_FACILITY/` (default
`demo-clinic`), filled with made-up people whose password is `password`. Never
seed a real facility this way:

```bash
php artisan tenants:seed --class=DemoEnvironmentSeeder --tenants=demo-clinic
```

GitHub runs the same tests on every pull request (the `browser` job).

## Deployment

Every push to `main` is tested and deployed to the VPS by
`.github/workflows/deploy.yml` (shared OKJTech deploy-kit): central and facility
migrations run automatically. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for
secrets, the first deploy and rollback, and [`docs/BACKUPS.md`](docs/BACKUPS.md) for
backups and restoring.

---

© OKJTech. Proprietary — all rights reserved. Not for redistribution.
