# Project: Onboarding v2: guided sign-up, self-serve setup, verified documents

Status: **Phases 1–7 built**; follow-ups listed under "Open questions". Owner: OKJTech. Tracking: GitHub epic
"Onboarding v2", with one issue per phase below.

Source of truth for document fields:
[`onboarding-v2/RESEARCH_ADDENDUM.md`](onboarding-v2/RESEARCH_ADDENDUM.md).
Where this plan and the addendum disagree, the addendum wins. Sample documents
(parser fixtures) are in `onboarding-v2/samples/`. Regulator notices and forms
used as background are in `onboarding-v2/reference/`.

## Why

Today a facility fills in one long form on `/get-started`, then waits for a
superadmin to read it, contact them and approve. The project has three goals:

1. **Less drop-off.** A short, stepped form that feels like progress, with
   choices to tap instead of text to type.
2. **No idle wait.** Once the email is verified, the facility gets its own
   dashboard straight away, in a limited *setup* mode (branding, public pages,
   2FA and passkeys).
3. **Fast, checkable verification.** The facility uploads its official
   documents. OCR reads them into fields, the system cross-checks them, and the
   superadmin reviews a pre-filled, pre-checked file instead of a blank one.
   Approval unlocks the clinical features.

## Prototype rules (until launch)

This is a prototype to prove the solution.

- Build and test **only with sample and demo documents**: the fixtures in
  `onboarding-v2/samples/`, or synthetic ones. Do not onboard real facilities
  or collect real directors' ID documents.
- Keep the consent step and privacy notice in the wizard anyway, so the flow
  has its production shape.

### Pre-launch checklist

- [ ] OKJTech registered with the ODPC as a data controller and processor.
- [ ] Hosting location confirmed against the Data Protection Act's rules on
      transferring (health) data outside Kenya.
- [ ] Privacy notice reviewed for real use, covering the documents, OCR and the
      optional cloud fallback.
- [ ] VPS RAM confirmed and the OCR engine chosen to match (see Phase 4).

## Lifecycle

```
Get Started wizard ─▶ email verified ─▶ facility provisioned (status: setup)
                                          │  branding, public pages, 2FA/passkeys,
                                          │  upload documents
                                          ▼
                       documents submitted (status: in_review)
                                          │  OCR + cross-checks → pre-verification report
                                          ▼
              superadmin review ─▶ approved (status: active, all features)
                                └▶ changes requested (back to setup, with reasons)
```

The existing `facility_requests` row stays the record of the application. The
tenant gains a `verification_status`: `setup`, `in_review`,
`changes_requested`, `active` or `suspended`. Feature gating reads that status.

## Phase 1: Stepped Get Started wizard

Replaces the single form and its free-text "Anything we should know?". The
wizard shows one question group per step, a progress bar, and Back/Continue
buttons. Answers are kept if the user steps back or reloads. Choices are cards
or chips wherever possible.

| Step | Asks | Input |
|---|---|---|
| 1 Facility | Facility name. Type: the 16 Form XIII types (addendum §12), shown as cards in groups, plus a "Not sure" path that uses a synonym map (e.g. "medical centre" → primary care hospital, "clinic" → dispensary, "health centre" → basic health centre). Ownership: the 5 Form XIII classes. KMPDC level: 2–6 plus an optional sub-letter (A or B) as printed on the licence (e.g. `3A`), stored as a **string** and compared on the leading digit. County. **MFL facility code** (optional, 5–6 digits, with an "I don't know" option). | text, cards, county search-select, code input |
| 2 Services | Outpatient, inpatient, maternity, theatre, laboratory, pharmacy, imaging, dental, eye, physiotherapy, telehealth, emergency, **ambulance** | multi-select chips |
| 3 Size | Staff (1–5, 6–20, 21–50, 51–200, 200+). Beds (none, 1–10, 11–50, 51–200, 200+). Patients per day (<20, 20–50, 50–150, 150+). Branches (1, 2–5, 6+). | chips |
| 4 Today | Current records (paper, spreadsheets, another system, then which one as chips plus "other"). Payers (SHA, private insurers, cash). Go-live (now, within 1 month, within 3 months, exploring). | chips |
| 5 You | Name. Role (medical superintendent, facility in-charge, director/owner, administrator, IT, other). Work email. Phone. Privacy notice and consent. | text, select, checkbox |
| 6 Verify | *Phase 2:* a 6-digit code sent to the email, then a password or a passkey. Until Phase 2 ships, step 5 submits the request as today. | code input |

Steps 2–4 also pre-select the required documents (Phase 3) and the modules
switched on at provisioning.

**Done when:**

- The wizard replaces `resources/views/central/get-started.blade.php`.
- Steps are validated on the server one at a time, and a final submit
  re-validates everything.
- The honeypot and the `throttle:get-started` rate limit are kept.
- The new answers are stored on `facility_requests` by a central migration.
- The control-plane request page shows the new answers.
- Tests cover per-step validation, the honeypot, the duplicate-request rule and
  the stored answers.

## Phase 2: Provision on verification; setup mode

- After the email is verified, the provisioner runs automatically (no
  superadmin click) and creates the tenant with `verification_status = setup`.
  Rate-limit per email and IP. Unverified requests expire after 24 hours.
- The **setup-mode dashboard** shows a "Finish setting up" checklist and only
  these features:
  - **Branding:** logo, brand colours (with a contrast check), favicon, with a
    live preview of the dashboard and the public site.
  - **Public pages:** about, services (pre-filled from step 2), contacts and
    opening hours, as a preview only. They are published on approval.
  - **Security:** TOTP 2FA, passkeys (WebAuthn), recovery codes, and inviting
    co-admins.
  - **Documents:** the upload checklist (Phase 3).
- Everything clinical (patients, consultations, billing, lab, pharmacy, SMS,
  interoperability) is gated by a policy on the status and shows "Available
  after verification", not an error.

**Done when:** a verified request yields a tenant in `setup`. Gated routes
return the "after verification" state. Branding and security settings work and
persist. Tests cover gating per status.

**Status:** shipping as three PRs.
- **2a** (email code, password, provisioning in setup mode, gating, setup
  checklist, a temporary "Activate facility" button in the control plane):
  `GetStartedAccountController`, `App\Onboarding\EmailCodes`,
  `EnsureFacilityVerified` (allowlist `OPEN_IN_SETUP`), `SetupController`.
  Locked pages redirect to the checklist with the message rather than an
  error. Unconfirmed requests expire 24 hours after the last code was sent
  (`tibu:expire-requests`, hourly; status `expired`, its own tab in the
  control plane); the code itself expires after 15 minutes.
- **2b** (branding and public-page preview): `/setup/branding`
  (`BrandingController`) sets name, logo, favicon, brand colour and contacts,
  with a live preview. The colour must reach 3:1 contrast with white text
  (`App\Support\Colour`) and re-points the design tokens on every page
  (`FacilityBranding::brandCss`). Uploads are PNG/JPG/WebP/ICO only (no SVG).
  Public pages are a staff-only preview in setup mode (guests get 403), and
  start from the wizard's services and contacts (`PublicSiteDefaults`).
- **2c** (security): two-step sign-in with an authenticator app
  (`App\Security\Totp`, RFC 6238, in-house rather than a package; secret and
  recovery codes encrypted on `users`; a used code can't be replayed),
  8 one-time recovery codes, the sign-in challenge after the password (and
  after Google sign-in), and co-admin invites from the checklist (the invitee
  sets a password through an emailed link).
- **Passkeys** (own PR): `App\Security\WebAuthn`, in-house rather than
  `laravel/passkeys` (0.x, central routes and migrations, while Tibu's users
  live in per-facility databases). Registration uses attestation "none" and
  the browser's `getPublicKey()` (SPKI), so no CBOR/COSE parsing; sign-in
  checks client data (type, challenge, origin), authenticator data (RP hash,
  user present and verified, counter) and the ES256/RS256 signature with
  openssl. User verification is required, so a passkey sign-in skips the
  authenticator-app code. Keys live in each facility's `passkeys` table.

## Phase 3: Document checklist and upload

Uploads go to private per-tenant storage (not `public/`).

- **Files:** PDF, JPEG, PNG or HEIC, up to 10 MB. The MIME type is sniffed, the
  SHA-256 hash is stored, and files are never served without auth.
- **Per document:** type, file, uploader and time, status (`uploaded`,
  `processing`, `extracted`, `accepted`, or `rejected` with a reason) and the
  computed expiry.

### Document types

**Status** follows the addendum's table. A **confirmed** type has a real
parser, tested against its samples. An **unconfirmed** type gets a stub parser
that returns no fields and marks the document "manual entry", so the
superadmin types the values in.

| Code | Document | Issuer | Required | Status | Parser |
|---|---|---|---|---|---|
| `kmpdc_licence` | Annual health institution operating licence | KMPDC | **Yes** (current year) | Confirmed (2019 layout) | Real (§1) |
| `kmpdc_registration_cert` | One-time health institution registration certificate | KMPDC | Optional | Unconfirmed, no sample | Stub, manual entry |
| `business_reg` | Certificate of incorporation (modern PVT- or legacy Cap. 486), business name certificate, or trust/NGO certificate | BRS / NGO Board | Yes | Confirmed (2 layouts) | Real (§3) |
| `cr12` | CR12 official search, no more than 6 months old (companies only) | BRS | Yes, for companies | Confirmed (2 layouts) | Real (§4) |
| `kra_pin` | KRA PIN certificate of the entity | KRA | Yes | Confirmed (public sample) | Real (§13) |
| `odpc_cert` | Certificate of registration as data controller/processor | ODPC | Yes | Confirmed (2025) | Real (§2) |
| `county_permit` | Single business permit | County | Yes | Confirmed for **Nairobi only** (4 generations) | Real for Nairobi (§5). **Manual entry for other counties.** |
| `director_id` | ID or passport of the applicant | NRB / Immigration | Yes | Unconfirmed | Stub, manual entry |
| `authorisation_letter` | Letter authorising a non-director applicant | Facility | If the applicant is not a director | n/a (free-form) | Manual entry |
| `incharge_licence` | Practising licence of the officer in charge | KMPDC, NCK or COC | Yes | Unconfirmed (low-res blank template only) | Stub, manual entry |
| `pharmacy_licence` | Premises licence | PPB | If pharmacy is selected | Unconfirmed | Stub, manual entry |
| `lab_licence` | Laboratory licence | KMLTTB | If laboratory is selected | Unconfirmed | Stub, manual entry |
| `imaging_licence` | Radiation facility licence | KENRA | If imaging is selected | Unconfirmed | Stub, manual entry |
| `ambulance_registration` | Ambulance and emergency care registration (addendum §7) | KMPDC | If ambulance/emergency is selected | Unconfirmed | Stub, manual entry |

**Not collected:** building plans, sanitation inspection report, NEMA
certificate, and staff-by-staff licences. KMPDC checks these before it issues
the licence (see `reference/kmpdc_form_xiii_page1.png`).

**Optional later (addendum §9.15):** an "SHA-ready" pack with a tax compliance
certificate, bank confirmation letter and beneficial ownership declaration.

**Rejected uploads:** a KMPDC *payment confirmation* uploaded into the licence
slot is detected by its title and rejected ("This is a payment receipt, not
the licence"). Its Registration No. may still be kept as a supporting value.

**Done when:** the checklist is built from the wizard answers. Upload, replace
and delete work with every status. Files are private. Tests cover the
conditional slots (pharmacy, lab, imaging, ambulance, CR12 only for companies).

**Status:** built. `App\Onboarding\DocumentTypes` holds the catalogue and the
per-facility checklist; `facility_documents` (central) holds one current file
per slot on the private `onboarding` disk (not tenant-scoped, never under
`public/`). The documents page asks "How is your facility registered?" when the
ownership answer doesn't settle it (it decides the CR12). Files are served
inline with `nosniff`, `no-store` and a sandboxing CSP, to the facility's own
admins and to superadmins (`control.documents.show`), who see the list on the
request page. Detection of a KMPDC payment receipt waits for OCR (phase 4).

## Phase 4: OCR pipeline

Decision: **free self-hosted OCR by default, with an optional Claude Haiku
fallback that is off until enabled in the control plane.**

- An upload queues the `ExtractDocument` job, one at a time per worker.
- **Step 1, text.** PDFs with a text layer are read with `pdftotext` (free and
  instant). Scans and photos go to the OCR engine, chosen by
  `config('onboarding.ocr.engine')`:
  - `paddle` (default): PaddleOCR through a small Python CLI. It needs about
    1–2 GB of free RAM while it runs.
  - `tesseract`: about 200 MB, for a small VPS. It is less accurate on photos.

  The engine is loaded per job, with no resident model. The job logs each
  document's **peak memory**, duration and engine, so the VPS can be sized from
  real numbers.
- **Step 2, QR and barcodes.** QR decoding with `zbarimg` (free; built, see
  below). The payloads feed the QR checks in Phase 6.
- **Step 3, fields.** A parser per document type lives in
  `app/Onboarding/Parsers`. It **anchors on the printed label first, then
  validates with a regex**, never searching the whole page for a pattern
  (addendum §8). It returns each value with a confidence score. Patterns
  (addendum §8):
  - KRA PIN: `\b[AP]\d{9}[A-Z]\b`. First repair OCR digits in the nine digit
    positions (O→0, I/L→1, S→5, B→8).
  - Modern incorporation number: `\bPVT-[A-Z0-9]{6,9}\b`, with no O/0 repair.
    Legacy: `\bC\.\s?\d{4,6}\b`. CR12 older companies:
    `\bCPR/\d{4}/\d{3,7}\b`.
  - ODPC ID: `\b[0-9A-Z]{3}-[0-9A-Z]{4}-[0-9A-Z]{4}\b`.
  - KMPDC registration no.: after the `RegNo` anchor, `\b\d{5,7}\b`, kept as a
    string because of the leading zeros. `KMPDC/REN/…` is a letter reference,
    not a facility number.
  - Nairobi permit: `\bUBP\d{6}\b`, `\bSBP-[A-Z0-9]{8}\b`, or after the
    `Business ID` anchor, `\b\d{6,8}\b`.
  - MFL code (on any document that prints one):
    `(?:MFL|MFL CODE|FACILITY CODE)[:. -]*(\d{5,6})`.
- **Date parsing** (addendum §9.10), as shared helpers with tests:
  - `dd-mm-yyyy` and `dd/mm/yyyy`;
  - `07 JUN, 2024`, `29TH JUL, 2013` and `1st January 2022`;
  - `2011-05-16`;
  - dates in words, e.g. "this ELEVENTH Day of MAY … Nineteen Hundred and
    EIGHTY SEVEN";
  - **ambiguous `xx/xx/yy`**: parse as both dd/mm and mm/dd, and keep the
    reading where effective → expiry matches the printed duration (e.g.
    "12 Months"). If neither or both fit, flag the date for manual entry.
- **Step 4, optional fallback.** If a required field is missing or below the
  confidence threshold, and the fallback is enabled, that page is sent to
  `claude-haiku-5-5` with the document's field schema as structured output.
  That costs about $0.001 per page. Each call is logged with its cost, under a
  monthly cap.
- Every value keeps its source (`ocr`, `pdf_text`, `qr`, `llm` or `manual`)
  and confidence. The original file is never altered.

**Status:** built, with **Tesseract as the default** (the VPS has 1.9 GB RAM;
Tesseract peaked at about 150 MB per document; `ONBOARDING_OCR_ENGINE=paddle`
switches engines after a RAM upgrade). Images are flattened, greyscaled and
upscaled to about 2400 px first (`TextExtractor::prepare`), which recovered
most fields on the low-resolution samples. Parsers are in
`app/Onboarding/Parsers`; `tests/Fixtures/ocr/*.txt` is the real OCR text of
each sample, and `ParsersTest` has one test per sample. What OCR still gets
wrong on the samples (e.g. O/0 in PVT- and SBP- numbers, a blurry postal box,
the 1987 typewritten certificate, two redacted CR12s) comes back as low
confidence or not at all, never guessed. **Not yet:** the optional Claude
fallback (step 4), a separate follow-up.

**QR decoding (step 2): built** with `zbarimg` (`apt install zbar-tools`,
a few hundred KB) instead of OpenCV. `App\Onboarding\Ocr\QrReader` reads the
same cleaned-up, upscaled image the OCR uses (at the samples' own size zbar
missed three of six codes; upscaled it reads all of them, about a second
each); a PDF with a text layer has its first page rendered just for this.
`App\Onboarding\Parsers\QrFields` turns the payloads into `qr_*` fields
(source `qr`, confidence 1), stored beside the printed values, never in their
place: KMPDC `qr_host`/`qr_type`; ODPC `qr_name`, `qr_expiry`, `qr_category`,
`qr_issue_no`; Nairobi permit `qr_number` (e-verify link, text block or bare
number). A KMPDC QR of `type=facility_receipt` rejects the upload as a
payment receipt even when the text couldn't be read. A missing `zbarimg` or
an unreadable code only means no QR fields. Barcodes (CR12, incorporation)
stay out: too low-resolution on the samples.

**Done when:** each **confirmed** parser passes **one test per sample in
`onboarding-v2/samples/`**, asserting the fields listed in the addendum. The
date helpers have their own tests. Unconfirmed types return "manual entry".
The engine is switchable by config, and peak memory is logged.

## Phase 5: Superadmin verification UI

On `/control/requests/{id}`, the superadmin sees the document list with
status chips. Each document opens a split view:

- the scan on the left, with zoom and rotate;
- the extracted fields on the right, as **editable inputs pre-filled by OCR**,
  with source and confidence badges.

Unconfirmed types open straight to empty inputs ("Enter from the document").

**MFL code:** if the applicant gave one, the superadmin sees a "Look up on
KMHFL" link and a manual **"MFL code verified on KMHFL"** tick. The KMHFL
record's county and name are checked by hand; there is no public API.

**Actions:**

- per document: accept, or reject with a reason (from a list, plus a note);
- whole application: approve (status becomes `active`) or request changes
  (status becomes `changes_requested`, and the facility sees the reasons on
  its checklist).

Every change is audited: who, when, and old → new.

**Status:** built. `/control/requests/{id}/documents/{doc}` is the split view
(`DocumentReviewController`, `Control/Requests/Document.jsx`); field lists per
type are `DocumentTypes::FIELDS`, reject reasons `DocumentTypes::REJECT_REASONS`.
Edited values become source `manual` (confidence 1). "Verify facility"
(`control.requests.verify`) requires every required document to be accepted,
then leaves setup mode and emails the facility; "Ask for changes" emails the
note and the rejected documents, and the facility sees the note on its setup
checklist. The audit trail is `onboarding_audits` (append-only). The status
stays `setup` while changes are requested (the note marks it), rather than a
separate `changes_requested` status. The phase 2a "Activate facility" button
is replaced on the request page by "Verify facility".

**Done when:** a superadmin can review, edit, accept or reject each document,
and approve or request changes. The audit trail is recorded. Tests cover the
permissions and status transitions.

## Phase 6: Cross-checks and pre-verification result

Rules run after extraction and after every manual edit. Each rule gives pass,
warn or fail with an explanation. The top of the review page shows the overall
result: **Ready**, **Needs attention** or **Failed**.

**Status:** built. `App\Onboarding\Checks\CrossChecks` is a pure rule set
(unit-tested on sample values); `PreVerification` feeds it the request's
non-rejected documents and runs it on every load of the request page, so the
result follows manual edits. Thresholds: match ≥ 0.9, warn ≥ 0.75. The QR checks
below are built (group "QR codes"); permit numbers are compared ignoring case,
dashes and O/0, so an OCR misread doesn't raise a false warning.

Names are compared after normalising (uppercase, punctuation removed, tokens as
a set to tolerate word order, and "LTD"/"LIMITED" folded). Fuzzy match
threshold: 0.9.

**Same entity**

- The company name on the incorporation certificate ≈ CR12 COMPANY ≈ KRA PIN
  taxpayer name ≈ ODPC organisation name ≈ permit business name.
- The incorporation company number equals the CR12 company number.
- **The permit's KRA PIN equals the KRA PIN certificate's PIN.** Permits print
  the PIN.

**KMPDC licence vs the wizard** (there is no proprietor check, because the
licence prints no proprietor)

- The licence institution name ≈ the wizard's facility name.
- The licence county equals the wizard's county.
- The **leading digit** of the licence level equals the wizard's level.
- The licence ownership class matches the wizard's ownership.
- `max_inpatients` is consistent with the wizard's beds (e.g. 0 in-patients
  with "none" beds).
- The licence year is the current year.
- A type mismatch (after the synonym map) is a **warn**.

**Same people**

- The applicant's ID name matches a CR12 row whose description contains
  DIRECTOR, **matched by name only**, because the CR12 prints no ID numbers. If
  there is no match, an authorisation letter must name the applicant and be
  signed by a director.
- The applicant's ID number is only checked for the ID document's own format.
- The in-charge licence name matches the in-charge named in setup.

**QR checks** (free, from Phase 4 step 2; a mismatch is a **warn**, not a fail)

- KMPDC licence: the QR host and `type=facility_licence` are as expected.
- ODPC: the QR name, expiry and category equal the printed values. The QR's
  `AppNo…` differs from the printed serial; store both, don't compare them.
- Nairobi permit: the QR number equals the printed permit/business number.

**Validity and expiry** (addendum §9.11)

| Document | Expires | Reminder |
|---|---|---|
| KMPDC licence | 31 December of the licence year | November and December |
| ODPC certificate | 2 years from `valid_from` | 60 and 30 days before |
| County permit | 12 months from the effective date, **not** the calendar year | 30 and 7 days before |
| CR12 | Accepted only if the **search date** is within the last 6 months | n/a (onboarding only) |
| KRA PIN | No expiry | n/a |
| Unconfirmed types | The date entered by the superadmin | 30 and 7 days before |

**Services vs licences**

- Each selected service that needs a licence (pharmacy, lab, imaging,
  ambulance) has one.

**Duplicates**

- The same KMPDC registration no., KRA PIN, MFL code or file hash is not
  already used by another facility.

The superadmin always makes the final decision. The result only ranks and
explains.

**Done when:** every rule has a unit test with pass, warn and fail cases built
from the samples. The overall result shows on the review page and updates
after manual edits.

## Phase 7: After approval

- Unlock the features, publish the public pages, and notify the facility by
  email and in-app.
- Expiry tracking per the table above. A renewal upload goes through the same
  pipeline.

**Done when:** approval flips the status and unlocks the routes. Reminders are
scheduled and tested with a fake clock.

**Status:** built. "Verify facility" (phase 5) already flips the tenant to
`verified`, which opens every route and the public pages; it now also leaves an
in-app notice for the facility's admins (`FacilityNotice`, database channel)
beside the email. `App\Onboarding\Expiry` holds the thresholds from the table
above (KMPDC 60/30 days = 1 Nov and 1 Dec; ODPC 60/30; permit and others 30/7;
CR12 and KRA PIN never). `tibu:document-expiry` runs daily at 07:15 Nairobi time
over accepted documents of verified facilities, emails the contact and notifies
the admins, and records each reminder in the onboarding audit as
`threshold:expiry-date`, so it goes once, a missed run sends it late, and a
renewal with a new date starts afresh. A renewal is an upload on the Documents
page, which replaces the old file and runs the same OCR and review pipeline; the
page shows each document's expiry and asks for the renewal when it is due.

## Open questions

1. More samples: the KMPDC registration certificate, a current-year KMPDC
   licence, legible practising licences (KMPDC, NCK, COC), PPB, KMLTTB and
   KENRA licences, a non-Nairobi permit, ambulance registration, and possibly
   NCK/COC *facility* licences (nurse- or clinical-officer-run facilities).
   **The user is collecting these.**
2. VPS RAM and core count (`free -h`, `nproc`), to choose `paddle` or
   `tesseract`.
3. Registry lookups for a later "issuer confirmed" check: the KMPDC SMS 20547
   service, the BRS SMS service (`BRS` to 21546), and the KRA PIN checker.
4. Deferred follow-ups from the phases above:
   - Done: QR decoding and the QR checks. The VPS needs
     `apt install zbar-tools`.
   - Phase 4 step 4: the optional Claude Haiku fallback, off by default and
     switched on from the control plane.
   - Done: an explicit `in_review` status. Once every required document is
     uploaded (none rejected), the facility clicks "Submit for review" on its
     Documents page: the tenant moves to `in_review` (still locked; uploads
     paused), `facility_requests.submitted_at` is set, the superadmins are
     emailed, and the request shows under "Documents submitted" in the
     control plane. "Ask for changes" sends it back to `setup`; "Verify
     facility" works from either status.

## Sources

See the addendum's sources, plus:

- KMPDC Form XIII and requirements:
  https://kmpdc.go.ke/resources/forms/2024/KMPDC_Application_for_Registration_of_a_New_Health_Institution_FORM_XIII.pdf
- KMPDC online portal manual: `onboarding-v2/reference/KMPDC_OSP_Procedure_Manual_Facilities.pdf`
- ODPC mandatory registration for health facilities:
  https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-on-Processing-of-Health-Data.pdf
- KMHFL: https://mfl-public.readthedocs.io/en/latest/02_facilities.html
- Claude vision token cost: https://platform.claude.com/docs/en/build-with-claude/vision
