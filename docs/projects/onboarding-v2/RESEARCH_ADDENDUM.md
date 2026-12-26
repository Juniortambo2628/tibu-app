# Onboarding v2 — research addendum (v2, 2026-10-13)

Field maps confirmed against real document samples, a review of the Gemini
research doc ("Tibu -Health-Licensing-Research"), and corrections to
`docs/projects/ONBOARDING_V2.md`. Three real-layout samples (the KMPDC manual's two examples and a blank template)
and three specimens drawn for the tests are in `samples/`. The other documents
studied belonged to real companies and are not kept here; names and numbers
below are made up.

**Confirmation status per document type**

| Code | Status | Samples |
|---|---|---|
| `kmpdc_licence` (annual) | Confirmed, 1 sample (2019 layout) | `kmpdc_facility_licence_2019.png` |
| `kmpdc_registration_cert` (one-time) | **Unconfirmed — no sample** (see §15) | — |
| `kra_pin` | Confirmed, public sample | <https://flyingkites.org/documents/FK-KRA-PIN-Certificate.pdf> |
| `odpc_cert` | Confirmed, 1 sample (2025) | `odpc_certificate_2025.png` |
| `business_reg` (incorporation) | Confirmed, 2 layouts | `incorporation_modern_pvt_2016.png`, `incorporation_legacy_cap486_1987.png` |
| `cr12` | Confirmed, 2 layouts, 4 samples | `cr12_*.png` |
| `county_permit` | Confirmed for **Nairobi only**, 4 generations | `permit_nairobi_*.png` |
| `incharge_licence` (KMPDC practitioner) | Layout seen on a low-res blank template only | `kmpdc_practising_licence_template_lowres.png` |
| `pharmacy_licence`, `lab_licence`, `imaging_licence` | **Unconfirmed — no sample** | — |
| KMPDC payment confirmation (reject) | Confirmed | `kmpdc_payment_confirmation_2019.png` |

QR/barcode payloads below were decoded from the samples with OpenCV
(`cv2.QRCodeDetector`). The barcodes on the CR12 and incorporation samples
were too low-resolution to decode.

---

## 1. KMPDC annual facility licence

Source: KMPDC Online Services Portal manual, page 7. 2019 layout (regulator
then branded MPDB, domain `medicalboard.co.ke`); use labels as anchors.

| Field | Anchor | Sample | Notes |
|---|---|---|---|
| `issue_date` | `Issue Date:` | 01-07-2019 | dd-mm-yyyy |
| `licence_serial` | `No.` (top right) | 39609 | No separate "licence number". |
| `ownership_class` | `LICENCE TO OPERATE AS A … MEDICAL INSTITUTION` | PRIVATE | |
| `institution_name` | caption `Institution Name` | — | |
| `registration_no` | caption `RegNo` | 016577 | Numeric, **leading zeros** → string. |
| `postal_address` | caption `full address` | P.O. BOX 44839 00100 NAIROBI | Postal only. |
| `facility_type` | `To Operate As a:` | MEDICAL CENTRE | Not a Form XIII type → synonym map. |
| `level` | `in Medical Institutions:` | LEVEL 3A | Sub-levels exist → string. |
| `county` | `Authorised County for the Institution` | NAIROBI | |
| `max_inpatients` | `Maximum number of In-patients` | 0 | |
| `expiry` | `Shall Expire on the Last Day of` | December 2019 | Always 31 December. |
| `valid_from` | `Dated This` | 1st day of January 2019 | |
| `qr_payload` | QR | `http://osp.medicalboard.co.ke/auth?type=facility_licence&id=<32 hex>` | Lookup link, not a signature. |

**Not printed:** proprietor/directors, physical location, services, officer
in charge.

**Payment confirmation (reject from the licence slot).** Title `Payment
Confirmation`; states it does not serve as a licence. Fields: Application
Date, Serial Number, Name, Registration No., Application Type, Premise,
Invoice Number/Date, Amount (Due/Paid/Balance), Payment Mode (`MPESA: <code>`),
Date of Payment, Original Payment ref No. Its Registration No. is usable as a
supporting cross-check.

**Renewal:** KMPDC's renewal notices ask facilities to renew the next year's
licence before 31 December, online at `osp.kmpdc.go.ke`.

## 2. ODPC certificate of registration

Sample: `odpc_certificate_2025.png` (online-generated certificate).

| Field | Anchor | Sample |
|---|---|---|
| `serial_no` | `Serial N0.:` (zero, not O) | 12345 |
| `organisation_name` | after `This certificate is awarded to` | Mfano Consultants (K) Limited |
| `odpc_id` | after `Identification` | `123-4567-89E1` — **alphanumeric** groups |
| `role` | after `as a` | Data Controller (or Data Processor) |
| `term` | `for a period of two (2) years` | 2 years |
| `valid_from`, `valid_to` | `Certificate Valid from dd/mm/yyyy to dd/mm/yyyy` | 26/08/2025 – 26/08/2027 |
| `place_of_issue` | `Place of Issuance:` | Kenya |
| `qr_payload` | QR | `Name - MFANO CONSULTANTS (K) LIMITED, Expiry Date - Thursday, August 26, 2027, Issue No - AppNo12345, Category - Data Controller` |

The QR repeats name, expiry and category in plain text, so they can be
cross-checked against the printed values for free. The QR's "Issue No"
(AppNo…) differs from the printed serial — store both; don't compare them.

## 3. Certificate of incorporation (BRS)

Two layouts:

| Field | Modern (Companies Act 2015) | Legacy (Companies Act, Cap. 486) |
|---|---|---|
| `company_number` | `No. PVT-AB312OLO` (single hyphen, 8 chars after) | `No. C.12345` |
| `company_name` | large line after `I hereby CERTIFY that,` | dotted line after `I hereby Certify, that` |
| `company_type` | bold phrase, e.g. `PRIVATE LIMITED COMPANY` | implied ("…is LIMITED") |
| `incorporation_date` | `is on this date 16 April, 2016` | words: `this ELEVENTH Day of MAY … Nineteen Hundred and EIGHTY SEVEN` |
| `act` | Companies Act, 2015 | Companies Act (Cap. 486) |
| other | barcode above the number; "system generated certificate" | — |

Legacy dates are written in words and need a words-to-date parser.

## 4. CR12 (BRS official search)

Two layouts:

**Table layout (2020 → 2025):** letterhead `BUSINESS REGISTRATION SERVICE …
<date>`, `To` block (who requested it), then `Records relating to the below
company held by the Companies Registry as at <date>`, then a key–value table:

| Row label | Sample values |
|---|---|
| COMPANY | MFANO TRADING LIMITED |
| COMPANY NUMBER | `CPR/2013/123456` (older companies) or `PVT-…` |
| NOMINAL SHARE CAPITAL | 100,000.00 |
| NUMBER AND TYPE OF SHARES (VALUE PER SHARE) | ORDINARY: 1000 (KES 100.00 EACH) |
| DATE OF REGISTRATION | `29TH JUL, 2013`, `2011-05-16`, `5TH SEP,` (formats vary) |
| REGISTERED OFFICE | P.O. box, phone, email, `COUNTY:, DISTRICT:, LOCALITY:, STREET:, BUILDING:` |
| POSTAL ADDRESS | |
| ENCUMBRANCES | sub-table DESCRIPTION / DATE OF INSTRUMENT / AMOUNT SECURED, often empty |

Then the people table: **NAME · DESCRIPTION · ADDRESS · NATIONALITY (or
COUNTRY) · SHARES**, a TOTAL row, a barcode and `REF NO: OS-XXXXXXX`.

**Letter layout (2020):** `No. PVT-3AB8CD7`, `RE: <COMPANY NAME>`, as-at date and
registration date in prose, people table Names/Description/Address/Nationality/
Shares, share capital and registered office in prose, footer: validate by SMS
`BRS` to 21546.

Key facts for parsing and cross-checks:

- **The CR12 prints no ID or passport numbers.** People are identified by name,
  role, postal address and nationality only.
- `DESCRIPTION` values seen: `DIRECTOR`, `SHAREHOLDER`, `DIRECTOR/SHAREHOLDER`,
  `SECRETARY`. Directors = description contains `DIRECTOR`. A secretary has no
  shares, so `shares` is optional.
- One person can appear twice (e.g. as SHAREHOLDER and as SECRETARY) — merge by
  name.
- The **search date** (letterhead date / "as at" date) drives the ≤ 6-month
  check, not the registration date.

## 5. County business permit (Nairobi only so far)

Four Nairobi generations, all different:

| Field | Unified Business Permit (2024) | SBP (2023) | SBP (2022) | SBP (2020) |
|---|---|---|---|---|
| Number | `LICENSE NO.: UBP012345` | `Permit ID: SBP-2A0123B4` | `Business ID 1234568` | `Business ID 1234567` |
| Business name | `BUSINESS NAME:` (printed twice, "X - X") | `Applicant / Business / Commercial Name` | same | same |
| KRA PIN | `KRA PIN:` | `KRA Pin:` | `KRA Pin` (an **A…** PIN: sole proprietor) | `KRA Pin` |
| Dates | `EFFECTIVE DATE 07 JUN, 2024`, `EXPIRY DATE 10 JUN, 2025` | `10/01/23` → `10/12/24` | `1st January 2022` → `31st December 2022` | `26th June 2020` → `25th June 2021` |
| Activity | code + description (`600 PROFESSIONAL, TECHNICAL…`) | `Activity Code: 115-Small Trader…` | `Activity Code 196` | `Activity Code 895` |
| Fee | total + breakdown (SBP, **FIRE**, PEST CONTROL) | total + words | total + words | total + words |
| Location | Unit, Floor, building, Plot, road, area | Sub County, Ward, P.O. Box, Plot, Road, Building, Floor, Door | P.O. Box, Plot, Road, Building, Door | same |
| QR | `https://nairobiservices.go.ke/everify/UBP012345` | text block: permit number, date generated, validity, service | `1734568` | `1234567` |

Notes:

- **Validity is 12 months from the effective date, not a calendar year**
  (Jun → Jun in two samples).
- **Date order is ambiguous on the 2023 SBP.** `10/01/23` → `10/12/24` with
  "Duration 12 Months" only fits as month/day/year (Oct 2023 → Oct 2024). Parse
  with both orders and pick the one that matches the printed duration;
  otherwise flag for manual entry.
- **QR vs printed number is a useful check.** It matched on three samples, but
  on the 2022 SBP the QR says `1734568` while the printed Business ID is
  `1234568`. That is exactly what the cross-check should flag.
- The Unified Business Permit's fee breakdown includes **FIRE** — relevant to
  SHA's fire-safety document.
- Other counties' permits will look different. Treat non-Nairobi permits as
  manual entry until samples exist.

## 6. KMPDC practitioner practising licence (officer in charge)

Only a low-resolution blank template. Structure: issued under the Medical
Practitioners and Dentists Act (Cap. 253); practitioner name; `of` (address);
`Registration No`; `duly registered on`; `Whose qualification(s) are`;
`Type of Practice`; `Discipline`; `Institution`; registered address; licensed
to practise for the year; `This licence is valid up to`; `Dated this … day of`;
QR; signed by the CEO/Registrar. Treat as **unconfirmed** — need a real,
legible one. Nurses (NCK) and clinical officers (COC) licences are separate
layouts, also unconfirmed.

## 7. Ambulance services (new conditional requirement)

KMPDC requires all ambulances and emergency care personnel to register with
the Council (public notice; application deadline 15 September 2025). If a
facility selects **ambulance/emergency services** in the wizard, add an
`ambulance_registration` document slot (unconfirmed layout).

---

## 8. Review of the Gemini research doc

All three tabs read (Documentations, Form JSON Schemas, Python Regex
patterns). The schemas are a reasonable starting shape, but several regexes
and fields don't match the real samples:

| Item | Gemini | Real samples | Fix |
|---|---|---|---|
| KRA PIN | `\b[AP]\d{9}[A-Z]\b` | `P051345678A`, `A001234567N` | ✅ Correct. Add OCR repair: in the 9 digit positions map O→0, I/L→1, S→5, B→8 before matching. |
| Incorporation (modern) | `PVT-[A-Z0-9]{3,7}-[A-Z0-9]{3,7}` (two hyphens) | `PVT-AB312OLO`, `PVT-3AB8CD7` (one hyphen) | **Wrong — matches nothing.** Use `\bPVT-[A-Z0-9]{6,9}\b`. Do not "repair" O/0 here: letters and digits are both valid. |
| Incorporation (legacy) | `\bC\.\s?\d{4,6}\b` | `C.12345` | ✅ Correct. Also add `\bCPR/\d{4}/\d{3,7}\b` (seen as company number on CR12s). |
| ODPC ID | `\d{3}-\d{4}-\d{4}` | `123-4567-89E1` | **Wrong — fails on letters.** Use `\b[0-9A-Z]{3}-[0-9A-Z]{4}-[0-9A-Z]{4}\b`. `ODPC/REG/…` is unverified. |
| KMPDC facility number | `KMPDC/…` or `F/\d{4,6}` | `016577` printed after `RegNo` | **Wrong.** Use the `RegNo` anchor + `\b\d{5,7}\b`. `KMPDC/REN/2023/(1)` in the samples is a letter reference, not a facility number. |
| Permit number | `BL-\d{5,10}` or `BCC-…` | `UBP012345`, `SBP-2A0123B4`, `1234568` | **Wrong — matches none.** Use `\bUBP\d{6}\b`, `\bSBP-[A-Z0-9]{8}\b`, or anchor `Business ID` + `\b\d{6,8}\b`. |
| KMPDC schema | sub-county, plot, officer in charge, issuance/expiry dates | none of these printed except dates | Use §1 fields. |
| CR12 schema | `identity_or_passport_number`, `shares_allocated` required | no ID numbers; secretary has no shares | Drop ID; add `description`, `nationality`; make shares optional; add `search_date`, `ref_no`. |
| Incorporation schema | `qr_code_string_data` | it's a barcode, not a QR | Rename `barcode_payload`; add `act`. |
| Permit schema | `calendar_year_validity` (integer), `plot_number` required | 12-month validity from effective date; plot often blank | Use `effective_date`, `expiry_date`; nothing in the address required. |
| ODPC schema | `certificate_number`, `registration_type` enum | `Serial N0.`, role | ✅ Close. Add `qr_payload`, `serial_no`. |
| OCR engine | Tesseract + PSM tuning | Plan uses PaddleOCR | Keep PaddleOCR; the regexes run on either output. |

General parser rule from the samples: **anchor on the printed label first,
then validate with the regex.** Searching the whole page for a pattern picks up
the wrong number (e.g. letter references, P.O. box numbers, phone numbers).

---

## 9. Corrections to ONBOARDING_V2.md

1. **`kmpdc_licence`:** use §1 fields. Require the current annual licence;
   registration certificate optional until a sample exists.
2. **Remove "KMPDC proprietor matches the entity".** Replace with: licence
   name ≈ wizard facility name; `county` = wizard county; leading digit of
   `level` = wizard level; ownership class = wizard ownership; `max_inpatients`
   consistent with wizard beds; licence year = current year.
3. **"Applicant's ID appears among CR12 directors" must match by name only.**
   The CR12 has no ID numbers. Compare the ID's name to CR12 rows whose
   description contains DIRECTOR (normalised: uppercase, drop punctuation,
   token-set match to tolerate name order). Use the ID number only to check the
   ID document's own format.
4. **Same-entity check:** company name on incorporation ≈ CR12 COMPANY ≈ KRA
   PIN taxpayer name ≈ ODPC organisation name ≈ permit business name;
   company number on incorporation = CR12 company number; **permit KRA PIN =
   KRA PIN certificate PIN** (permits print the PIN — a strong, cheap check).
5. **Levels** as strings with sub-levels; compare on the leading digit.
6. **Step 1 type/ownership options** from Form XIII (§12) with a synonym map; type
   mismatch = warn.
7. **Reject the KMPDC payment confirmation** in the licence slot.
8. **QR/barcode checks** (free, OpenCV): KMPDC licence host + type; ODPC QR
   name/expiry/category = printed values; permit QR number = printed number.
   Mismatch = warn, not fail.
9. **Regexes:** use the fixed patterns in §8.
10. **Dates:** parsers for `dd-mm-yyyy`, `dd/mm/yyyy`, ambiguous `xx/xx/yy`
    (resolve with printed duration), `07 JUN, 2024`, `29TH JUL, 2013`,
    `1st January 2022`, and dates in words (legacy incorporation).
11. **Expiry rules:** KMPDC licence 31 Dec (remind Nov/Dec); ODPC 2 years from
    `valid_from`; permits 12 months from effective date; CR12 ≤ 6 months from
    search date; KRA PIN no expiry.
12. **County permits:** Nairobi parser only; other counties manual entry.
13. **MFL code (§15):** optional wizard field "Facility code (MFL/KMHFL)", 5–6 digits; superadmin verifies it on the public KMHFL site. Never expect it on the KMPDC licence.
14. **New conditional slot** `ambulance_registration` when ambulance/emergency
    services are selected.
15. **Optional "SHA-ready" pack** (later): tax compliance certificate, bank
    confirmation letter, beneficial ownership declaration.

## 10. Prototype data rules

This is a prototype. Until launch:

- Use **sample/demo documents only** (these fixtures, or synthetic ones). Don't
  onboard real facilities or collect real directors' ID documents.
- Keep the consent step and privacy notice in the wizard anyway, so the flow is
  production-shaped.
- Before real facilities onboard: OKJTech ODPC registration, and a check of
  where the VPS is hosted against the Data Protection Act's rules on transferring
  health data outside Kenya.

## 11. Still needed

- Samples: KMPDC registration certificate; a current-year KMPDC licence; a
  legible practising licence (KMPDC, plus NCK/COC if in scope); PPB, KMLTTB,
  KENRA licences; a non-Nairobi county permit; ambulance registration.
- VPS RAM and core count (the panel screenshot shows 50 GB disk and 2,000 GB
  bandwidth but not RAM). PaddleOCR needs about 1–2 GB free while it runs.

---

## 12. Form XIII option lists (for the wizard)

Source: [KMPDC Form XIII](https://kmpdc.go.ke/resources/forms/2024/KMPDC_Application_for_Registration_of_a_New_Health_Institution_FORM_XIII.pdf).
(An older copy of Form XIII page 1 in the samples lacks the ODPC certificate
line; the 2024 form above includes it.)

- **Type of health institution (16):** dental clinic, dispensary, eye clinic,
  mobile clinic, basic health centre, comprehensive health centre, funeral home
  (stand-alone), maternity home, nursing home or cottage hospital, internship
  training centre, primary care hospital, county hospital, county referral
  hospital, specialized tertiary referral hospital, national referral and
  teaching hospital, specialized hospitals.
- **Ownership (5):** Government of Kenya, county government, privately owned,
  faith-based organization, NGO.
- **Category:** Level 2, 3, 4, 5, 6 (licences print sub-levels such as 3A).
- **Physical location:** county, sub-county, constituency, ward, town/market,
  road/street, prominent landmark, plot/LR number/building.
- **Capacity:** services offered, bed capacity, number of wards, beds per ward.
- **Officer in charge:** 3+ years post-registration, not in charge of another
  facility; fields: name, registration number, year of registration,
  regulatory body, current practice licence number.

## 13. KRA PIN certificate

Source: <https://flyingkites.org/documents/FK-KRA-PIN-Certificate.pdf>

| Block | Printed fields |
|---|---|
| Header | Certificate Date, Personal Identification Number |
| Taxpayer Information | Taxpayer Name, Email Address |
| Tax Obligation(s) table | Sr. No., Tax Obligation(s), Effective From Date, Effective Till Date (e.g. `N.A.`), Status (Active / Dormant / Cancelled) |
| Registered Address | L.R. Number, Building, Street/Road, City/Town, County, District, P.O. Box, Postal Code, Tax Area, Station |
| Footer | system-generated, no signature |

No expiry. Organisations' PINs start with `P`; individuals' (and sole
proprietors') with `A` — confirmed on the permits too.

## 14. SHA 2026–2029 contracting (provisional, news coverage)

Not required for Tibu onboarding; relevant for a later "SHA-ready" pack. Valid
facility licence, professional registrations, beneficial ownership
declaration, tax compliance certificate (12 months), bank account in the
facility's name + bank confirmation letter, functional EMR or approved claims
system. Per-service licences: lab (KMLTTB), pharmacy (PPB), imaging (KENRA);
SHA contracts per service. Allowed within 30 days: NSSF, NEMA, fire, NCPWD,
ODPC documents.
Sources: [Kenyans.co.ke](https://www.kenyans.co.ke/news/127041-sha-lists-requirements-healthcare-providers-seeking-contracts),
[Soko Directory](https://sokodirectory.com/2026/10/sha-sets-new-licensing-requirements-for-hospitals-under-2026-2029-contracts/),
[The Standard](https://www.standardmedia.co.ke/article/2001559453/sha-gives-counties-30-days-to-secure-health-facility-contracts).

## 15. Facility registration certificate and MFL code (second Gemini answer reviewed)

**The gap is still open.** Neither image from the second search is a
registration certificate:

- *MOH 409 "Outpatient Therapeutic Program Health Facility Register"* is the
  cover of a Ministry of Health clinical register (a nutrition programme record
  book). Not a facility document. It is useful only as evidence that MoH forms
  identify a facility by **county, sub-county, facility name and MFL code**.
- *KMPDC "Form VI" Application for Registration of a Health Institution* (page
  1 of 13) is the older MPDB-era version of Form XIII. Its process list
  confirms that KMPDC issues **two** documents: a facility registration number
  and certificate, then a separate operating licence. No sample of the
  certificate itself.

**What to take from the Gemini answer, and what not to:**

| Claim | Assessment |
|---|---|
| The certificate is issued by MoH / Joint Health Inspections Secretariat / COC / NCK / PPB "depending on facility type" | Partly right. Private medical institutions are registered by KMPDC (Form XIII). Nurse-run and clinical-officer-run facilities are likely licensed by NCK and COC instead, which would mean three possible facility licence layouts — **confirm before building**. PPB licenses pharmacy premises, not the facility. |
| Certificate carries an **MFL code** | **Not on the KMPDC licence sample** (it prints the KMPDC RegNo `016577`). The MFL code is a separate Ministry of Health identifier from the Kenya Master Health Facility List. |
| `proprietor_or_operating_institution`, sub-county, ward, plot | Not printed on the KMPDC licence. Unverified for the registration certificate. |
| `gazette_notice_number`, `MOH/HFR/…` certificate IDs | No evidence found. Don't build for them. |
| MFL regex `(?:MFL\|MFL CODE\|FACILITY CODE)[:. -]*(\d{5,6})` | Reasonable as an anchored pattern for any document that prints the code. |

**MFL code — worth adding, as a wizard field rather than an OCR field.** The
KMHFL is the Ministry of Health's central list of public and private
facilities, each with a unique code ([Kenya Yearbook](https://sectors.kenyayearbook.go.ke/2022/04/30/kenya-master-health-facility-list/)).
Its public site can be searched by code or name and shows the facility's
county, sub-county, ward, services and regulation details
([KMHFL public docs](https://mfl-public.readthedocs.io/en/latest/02_facilities.html)).
SHA also accepts KMHFL registration for county facilities. No public API is
documented, so for the prototype:

- ask for the MFL code in wizard step 1 (optional, "I don't know" allowed);
- show the superadmin a "Look up on KMHFL" link and a manual
  "MFL code verified" tick;
- cross-check the KMHFL record's county and facility name against the wizard
  by hand for now.

**Recommendation:** stop hunting for the registration certificate for the
prototype. The annual licence already carries the registration number, level,
county and expiry, and it's the document facilities display and renew. Keep
`kmpdc_registration_cert` as an optional upload with manual entry.
