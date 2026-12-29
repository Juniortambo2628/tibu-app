# Tibu on the OKJT kit

Tibu was the last OKJ Technologies flagship not on the OKJT kit. This is the
plan for moving all of it, and where it stands. Conventions are in
`docs/FRONTEND.md`.

## Done

1. **Foundation.** Tailwind 4 and the kit's packages (`@okjt/site`,
   `@okjt/dashboard`, `@okjt/ui`, `@okjt/inertia`); Tibu's theme in
   `okjt.config.js` (all colour pairs pass the contrast check); two root views
   (`site` and `app`) with their own Inertia asset versions
   (`App\Support\SitePages`).
2. **The Tibu website** (`Pages/Central`: home, Get Started wizard and the
   steps after it) on `@okjt/site`. Turbo Drive and the Blade website are gone.
3. **Every facility's website** (`Pages/Website`: home, health journal,
   articles, policies) on `@okjt/site`, in the facility's name, logo and
   colour. Only the CMS settings the website shows are sent to the browser
   (`App\Support\FacilityWebsite`).
4. **The dashboard frame.** The facility app and the control plane both sit in
   the kit's dashboard shell (`Shell/DashboardFrame.jsx`). The pages inside it
   are still Bootstrap: `resources/css/app.css` puts Bootstrap, Font Awesome,
   tibu-core and app-theme in a `legacy` cascade layer under the kit's Tailwind
   classes, so both look right side by side.
5. **The shared components** (`resources/js/Ui/`, with the same props, so
   every page using them moved at once): `PageHeader` on the kit's
   `AdminPageHero`, `PaginationFooter` on `AdminPagination`, `TableActions` on
   `ContextMenu`, `TextInput` / `FormSelect` on `AdminInput` / `AdminSelect`,
   the buttons on `buttonClass`; `StatCardGrid`, `DashboardPanel`,
   `DashboardTable`, `EmptyState`, `StatusBadge` / `Tag`, `FactList`, the form
   pieces and the dialogs drawn in the kit's look. The facility app's top bar
   is the kit's `NotificationsBell` (messages and notifications) and
   `AccountMenu`; the control plane's too. Bootstrap's and tibu-core's
   `!important` utilities with Tailwind's names (`p-4`, `border`, `hidden`)
   moved to `legacy-utilities.css`, scoped away from kit-drawn parts
   (`tibu-kit`) and back into the page markup they wrap (`tibu-slot`), and
   Tibu's tokens that shared Tailwind's names (`--radius-lg`, `--shadow-lg`)
   are now `--tibu-*`. Bootstrap fields and buttons still on the pages took
   the kit's size and corners, so the two kinds match side by side.

6. **Kit 0.55** (ui 0.16, dashboard 0.35, site 0.16). Cards have a hairline
   and no shadow, labels are not in capitals, and every dialog has the kit's
   shared look (`DIALOG`): `Ui/Modal.jsx` keeps headlessui, because most
   dialogs are a form around both the fields and the buttons, and
   `Ui/InfoModal.jsx` is the kit's own `Modal` with tabs. Selected rows use the
   toolbar's own selection bar, messages come from `MessageHost`, and every
   grid starts at one column, so no page is wider than a phone. After changing
   `okjt.config.js`, run `npm run theme`; `npm run theme:check` checks the
   file and its contrast.

## Still to do

Each phase leaves Tibu working and shippable. Move a whole module at a time,
Create and Edit together (they share one form).

### Phase 6: the page bodies, module by module

About 140 dashboard pages, in this order (busiest first): Dashboard,
Appointments, Patients, Consultations, Vitals, Queue, Lab and LabResults,
Prescriptions and Pharmacy, Invoices and Payments, Radiology, FollowUps,
Telehealth, Reports, then the admin modules (Users, Departments, Insurances,
Settings, CMS, Blog, ContactMessages, DoctorBlockOuts, Admin), Profile,
Notifications and Messages, Setup, and the control plane.

For each module:

- replace Bootstrap markup and `tibu-core` classes with the kit's components
  and Tailwind, and pass `kit` to `AuthenticatedLayout` (its content is then
  `.tibu-page`, where Bootstrap's same-named utilities don't apply, slots
  included);
- add the module to `KIT_DIRS` (`scripts/css-classes.mjs`) and as an
  `@source` in `resources/css/app.css`;
- move the shared pieces it is the first to need into `Ui/` (same props), and
  delete what's left of their CSS;
- delete the module's entries from `undefined-classes.baseline.json`.

A dialog opens outside the page, so its body's markup carries `tibu-kit`.

Done:

- **Dashboard** (`Pages/Dashboard.jsx`, `Pages/Dashboard/*`: every role's
  home). The role banner became the page header's description, the stat
  tiles and panels sit on a Tailwind grid, and the doctor's three queues are
  a `SegmentedControl` on the panel. Moved with it: `UnifiedToolbar` (now the
  kit's `AdminFloatingToolbar` on every page), `QuickActionCard`,
  `TableCells`, `PatientTableCell`, `PriorityBadge`; `RoleDashboardShell` and
  `DashboardHero` are gone. A table inside a panel no longer draws a second
  card. The pharmacist's "dispensed today" and "low stock" are counted (they
  showed 14 and 5 whatever the stock), and the admin's alerts tile and trend
  figures, which no data backed, are gone.
- **Appointments** (`Index`, `Show`, `Create`, `Calendar`; the guest
  confirmation and telehealth payment pages move with the sign-in pages in
  phase 7). The list's grid view, the quick view and the visit record are kit
  cards, `FactList`s and tags; booking is one `FormSection`, and "register a
  new patient" is a toolbar action and the patient picker's last option.
  FullCalendar takes the kit's colours (`.tibu-calendar` in `app.css`), and
  opening an event is a visit, not a page load. Moved with it:
  `DashboardSearch`, `DashboardSelect`, `UserAvatar`, `GridCardActions`, and a
  new `TextArea` (the kit's `AdminTextarea`).
- **Patients** (`Index`, `Show`, `Create`, `Edit`, `SharedRecords`, and the
  shared `Partials/PatientForm`). The form is four `FormSection`s on a
  Tailwind grid, with the gender as a `SegmentedControl`; the record is a
  profile column beside the clinical panels and tables. The walk-in dialog
  (`QuickPatientModal`) moves to `Pages/Patients/Partials/` and shows a
  failed registration in the dialog instead of an `alert()`. New with it:
  `Ui/Notice` (a page message: info, success, warning, danger). The
  toolbar now accents one action: the page's coloured main action, or else
  its last uncoloured one; the others are quiet. `PrintCards` is a print
  sheet, not a dashboard page, and stays as it is.
- **Consultations** (`Index`, `Create`, `Edit`, `View`,
  `Partials/ConsultationSections`). The long clinical forms were moved
  with a codemod (Bootstrap and tibu-core classes to Tailwind on the kit's
  tokens, `form-control` fields to `TextInput` / `TextArea` / `FormSelect`,
  `btn` to the `Ui/Buttons` constants), then by hand: priority is a
  `SegmentedControl`, the notices are `Notice`s, the switches `Checkbox`es,
  and the page's own toast markup gave way to the frame's react-hot-toast
  (which also fixes removing a pending lab request, whose success handler
  called a toast function that did not exist). `.tibu-row` in `app.css`
  stands in for Bootstrap's `.row`: twelve columns, a child spans them all
  unless it has a `col-span-*`. The list's quick view lost two
  "recommendations" that were fixed text, not the patient's. New with it:
  `Ui/Checkbox` (a labelled checkbox, or `asSwitch`), and `FormSectionNav`
  moved to `Ui/`. `Print` is a print sheet and stays.
- **Vitals, Queue and EmergencyTriage** (`Vitals/Index`, `Record`,
  `Edit`, `Queue/Index`, `EmergencyTriage/Create`). Moved with the same
  codemod. The urgency toggle is a `SegmentedControl`, the unit addons sit
  flush against their fields, and Record's observations box now saves what
  is typed (it had no change handler). `DashboardSelect` takes an
  `invalid` prop in place of the `is-invalid` class.
- **Lab and LabResults** (`Lab/Index`, `Create`, `Show`, `TestsCatalog`,
  `Samples/*`, `Tests/Form`, `LabResults/*`). Moved with the codemod, which
  now keeps spacing steps above Bootstrap's 5 as they are (these pages
  already mixed in tibu-core's larger steps). Priority is a
  `SegmentedControl`, the checkboxes are `Checkbox` or `CHECKBOX` with an
  `aria-label`, and the request's facts and notes use `MetaGrid` and
  `Note`, moved to `Ui/` from Patients/Show. Lab/Show hands its actions
  to the layout's toolbar, so the autosave status shares it instead of
  drawing a second toolbar on top, and it autosaves only while the results
  form is open. LabResults/Show read keys (`quantitative`, `narrative`)
  that Lab/Show never writes and fell back to printing the raw JSON; it now
  shows the parameters, observations and conclusion Lab/Show saves, and
  still reads the old keys. `Lab/Print` is a print sheet and stays.
- **Prescriptions and Pharmacy** (`Prescriptions/Index`, `Show`, `Create`,
  `Edit`, `Partials/PrescriptionForm`, `Pharmacy/Inventory`, `Medicines`,
  `PurchaseOrders`). The stock update's add / set choice is a
  `SegmentedControl`, and the dialog bodies carry `tibu-kit`. The list and
  the edit form read each item's `medicine_name`, which is what the
  prescription resource sends: the list said "Unknown" for every medicine
  and the edit form opened with the medicines blank. Stock at zero now
  reads "Out of stock". `FormField` still defaults to Bootstrap's
  `col-md-6`, which halves a field's width on a kit page; a test now asks
  every `FormField` on a kit page to say where it sits (`className`, even
  empty), which also fixed a half-width field in the consultation form.
  `Prescriptions/Print` is a print sheet and stays.
- **Invoices and Payments** (`Invoices/Index`, `Show`, `Create`,
  `Payments/Index`, `Show`, `Create`). The record-payment dialog is a
  two-column grid with `tibu-kit`; `no-print` / `print-only` became
  Tailwind's `print:hidden` / `hidden print:block`. Bootstrap's `ms-auto`
  on a column pushed it right in a flex row; in the kit's grid it only
  shrank the totals box, so it now starts at a column (`col-start-*`).
  `Invoices/Print` and `Payments/Print` are print sheets and stay.
- **Radiology and FollowUps** (`Radiology/Index`, `Show`, `Create`,
  `Edit`, `Partials/RadiologyForm`, `FollowUps/*`). Priority is a
  `SegmentedControl`, the report templates are kit buttons with
  `aria-pressed`, and the print variants are Tailwind's `print:`. Labels in
  capitals went to sentence case. `Radiology/Show` used `StatusBadge`
  without importing it and had crashed since the first commit; ESLint's
  `react/jsx-no-undef` was off, and is now on (it found nothing else).
- **Telehealth and Reports** (`Telehealth/Show`, `AdminIndex`,
  `Reports/*`). `ReportsNav` and `ReportDateFilter` moved from
  `Components/` to `Pages/Reports/Partials/` and onto the kit: kit buttons
  for the report links (`aria-current` on the open one), `FormField` date
  inputs, and the export choice in the kit's `ContextMenu` instead of a
  Bootstrap dropdown that needed Bootstrap's JavaScript. The consent
  sheet's notice and checkbox are `Notice` and `Checkbox`; recent invoices
  show a `StatusBadge`. `Telehealth/Index` (the public booking page) and
  `Telehealth/MeetingRoom` have no dashboard frame and move with the
  standalone pages.
- **Users, Departments and doctor block-outs** (`Users/*`,
  `Departments/*`, `DoctorBlockOuts/Index`). The user form and the
  block-out form were hand-built labels and inputs (the block-out one with
  pink focus rings from another theme); both are `FormField` grids now, with
  ids tied to their labels and the server's errors shown under each field.
  A department's status is a `Checkbox` switch and its staff picks use the
  table checkbox. Labels went to sentence case.
- **Insurances, Settings and Admin** (`Insurances/*`, `Settings/*`,
  `Admin/VoidAudit`, `Admin/MedicalProcedures`). The procedure catalog
  appended a stylesheet to `<head>` on import that redefined `rounded-xl`
  and `rounded-3xl` for every page after it; it is gone. The insurance
  cards lose their inline `<style>` for Tailwind's hover lift, the empty
  list is `EmptyState`, and the provider form, the API token form and the
  mail template form are `FormField` grids (the active switch is a
  `Checkbox`). The new-token alert is a `Notice`; the void audit's record
  tabs are kit buttons with `aria-pressed`. Status badges that toggle on
  click are plain buttons with an `aria-label` instead of a bordered
  button around a badge.
- **CMS, Blog and contact messages** (`CMS/*`, `Blog/*`,
  `ContactMessages/*`). The landing page settings, the service tabs and
  the blog form are `FormField` grids; a settings group holding only the
  layout order no longer shows as an empty card. A service tab's header
  was a clickable `<div>` and is a button with `aria-expanded`, and editing
  a tab no longer mutates the previous state. The blog cards lose their
  inline `<style>` (Tailwind has `line-clamp-*`) and their background-image
  thumbnails for `<img>`; the reply box on a message is a `TextArea` (it
  was a Bootstrap `form-control`) and the status is a `StatusBadge`.
- **Profile** (`Profile/Edit`, `Profile/Security`, `Profile/Partials/*`).
  The section tabs were Bootstrap `btn-*` buttons and are kit buttons with
  `aria-pressed`; the profile facts are a `MetaGrid`; the alerts (saved,
  verify your email, permanent action, recovery codes) are `Notice`s. Every
  field's label is now tied to its input; the department picker gets an
  `aria-label`, which `DashboardSelect` now passes to its combobox (a
  `<label htmlFor>` cannot name one). The `nyl-detail-panel`,
  `nyl-content-box` and `nyl-meta-*` rules had no other users and are gone.
- **Notifications and Messages** (`Notifications/Index`, `Messages/Index`).
  Notifications are a list with a `<time>` and an "Unread" label for screen
  readers, and the empty list is `EmptyState`. Messages lose the pink of an
  older theme (own bubbles, send button, focus rings) for the accent
  colour; the archived toggle is a kit button with `aria-pressed`, a
  contact shows `aria-current`, and the search box and message box get
  labels. The search box's typing went through a `e.targetvalue` typo
  (it fell back to the right value, by luck); fixed.
- **Setup** (`Setup/Index`, `Branding`, `Documents`). The step and upload
  buttons were Bootstrap `btn-primary` / `btn-light` and are kit buttons;
  the "changes asked" and "in review" alerts are `Notice`s; the "remove the
  current logo / icon" boxes are `Checkbox`es; the colour picker is a plain
  colour input (the kit's field forced it full width).
- **Control plane** (`Control/Facilities`, `Billing`, `Requests`; not
  `Control/Login`, which is phase 7). `ControlLayout` takes the same `kit`
  prop as `AuthenticatedLayout`. Ten Bootstrap alerts are `Notice`s; the
  status and document tabs are kit buttons in a labelled `<nav>` with
  `aria-current`; the billing form's `field()` helper built its column
  classes at run time (`col-md-3`, `col-12`), which hid them from the
  class check, and now uses grid spans; its suspend box is a `Checkbox` and
  its notes a `TextArea`. The last `nyl-table-cell-*` rules went with it.

### Phase 7: sign-in pages

`AuthLayout`, `GuestLayout` and `Pages/Auth/*` (patient and staff sign-in,
passkeys, two-step codes, password reset) and `Control/Login` onto the kit's
`AuthLayout` and `SignInPage`, `TwoFactorForm`, `ForgotPasswordPage`,
`ResetPasswordPage`, `VerifyEmailPage` (`@okjt/dashboard`, with
`passkeys.js`). The public pages that stay in the `app` view
(`Appointments/GuestConfirmation`, the telehealth payment page) move to
`site` here too.

Done:

- **Sign-in pages** (`Pages/Auth/*`, `Control/Login`). `Layouts/AuthLayout`
  is the kit's `AuthLayout` (in an `InertiaRouter`, as `.tibu-page`) with the
  facility's logo, and the page's picture and tagline as its `aside`. The
  forms use the kit's `AuthField`, `AuthSubmit`, `AuthError`, `GoogleButton`
  and, for the two-step code, `TwoFactorForm`; Tibu adds `AuthSelect` and
  `AuthCheck` in the same look. The kit's whole pages (`SignInPage`,
  `ForgotPasswordPage`, `ResetPasswordPage`, …) are not used: they sign in
  through `useAuth`'s JSON API, and Tibu's sign-in is Laravel's form posts
  and redirects; `SignInPage` also takes only an email, where Tibu's patients
  and staff may use a username. The forms keep posting with Inertia's
  `useForm`. `GuestLayout` is gone (its four pages use `AuthLayout`), and so
  are tibu-core's sign-in rules (`.auth-*`, `form-control-premium`,
  `btn-premium-lg`, the old registration steps). Registering goes back to
  step 1 when the server rejects a field there, so the error shows.
- **The two public booking pages** are facility website pages now
  (`Website/AppointmentRequested`, `Website/TelehealthPayment`, routes in
  `SitePages::ROUTES`), in the facility's website frame with its `Field` and
  pills. The payment page says when a code was already sent (it gave no sign
  before: the redirect's message had nowhere to show).
- **Telehealth's standalone pages.** The guide and consent form
  (`Website/TelehealthConsent`, route `telehealth.index`) is a facility
  website page; its signature pad uses pointer events and scales the pointer
  to the canvas (the ink used to land off the pointer whenever the box wasn't
  400 px wide). The call (`Telehealth/MeetingRoom`) is the Jitsi room under a
  slim Tailwind bar.
- **The shared components** (`resources/js/Components`): the reference
  picker and chips (Messages), the consultation drafts dialog, the quick
  medicine dialog, the quick switcher and the cookie banner are Tailwind;
  the switcher's button and the picker's search box gained labels.
  `TibuLogo` (unused) is gone, and with them their tibu-core and app-theme
  rules (`nyl-ref-tag`, `nyl-tb-filter-*`, `nyl-entity-picker*`,
  `tibu-list`).
- **Printed documents** (`Layouts/PrintLayout` and the invoice, receipt,
  prescription, consultation and lab prints, and the patient cards): Tailwind,
  with `print:` variants; the layout draws the documents' plain tables, and
  the A4 `@page` rule is in `app.css`. The patient cards take the facility's
  colour (they were Tibu pink whatever the facility).

### Phase 8: remove the old stack

Done:

- `bootstrap-local.min.css`, `tibu-core.css`, `legacy-utilities.css`,
  `app-theme.css` and `tokens.css` are deleted, with the `legacy` and `frame`
  layers and the `bootstrap` package. `app.css` is Tailwind (preflight
  everywhere), the theme and a few rules of Tibu's own
  (`.tibu-card`, `.tibu-row`, FullCalendar's colours, the A4 page). The
  scoping classes (`tibu-kit`, `tibu-slot`, `tibu-page`, `body.tibu-app`) and
  the layouts' `kit` prop are gone.
- The pages that read the old variables (`--brand`, `--line`, `--success` …)
  in inline styles use the theme's colours; `FacilityBranding::brandCss`
  sets only the kit's `--color-accent*` and `--color-action`.
- `<x-tibu-logo>` is styled inline (its rules were in `tokens.css`).
- `scripts/css-classes.mjs` checks every class in `resources/js` against
  Tailwind and the stylesheets; `undefinedClasses()`, its baseline and the
  PHP `DesignConsistencyTest` (which read `tibu-core.css`) are gone.
- `@headlessui/react` stays while `Ui/Modal.jsx` needs it for the focus trap
  (until the kit's dialogs trap focus, below).
- Font Awesome is gone (its stylesheet, web fonts and package). Icons are
  lucide-react through `Ui/Icon.jsx`, which keeps Tibu's icon names
  (`calendar-check`, `user-injured`) and reads a leading `fa-` as nothing,
  so names already stored (notifications, CMS service tabs, the dashboard's
  activity feed) still draw. The kit's pieces take `iconComponent(name)`.
  A test checks that every icon name in the code is one `Icon` knows.
- The CMS picks a service's icon from the ones the website draws
  (`Site/serviceIcons.js`) instead of typing a Font Awesome name.

The move onto the kit is complete.

## For the kit (OKJT repository)

Things Tibu works around today that belong in the kit:

- **`basename` on `InertiaRouter`** (`@okjt/inertia`). A facility's website
  lives under `/f/{facility}`; Tibu has its own copy with a basename
  (`Site/SiteRouter.jsx`).
- **The brand's name beside the logo** in `SiteNav` (`brand.showName`): a
  facility's logo is often a mark without its name. Tibu writes it with CSS
  (`.facility-site` in `site.css`).
- **A shell without collaboration.** Tibu has no sharing, version history or
  presence: it passes empty `ShareModal` and `HistoryDrawer` components and an
  `api` stub that only returns menu badges. A `collaboration: false` option
  would be clearer.
- **Menu badges without a heartbeat**: a `badge` on a nav item.
- **Active-item rules** (`match`) on nav items: the control plane's billing
  page for one facility lives under `/control/facilities/{id}/billing` and now
  highlights Facilities rather than Billing.
- **`AdminSummaryCards` with any CSS colour**: it appends an alpha to a hex
  colour (`${color}15`); `color-mix()` would take tokens. And a `trend` in the
  plain variant. Tibu draws its own (`Ui/StatCardGrid.jsx`).
- **`AdminCard` passing other attributes on** (`id`, `data-*`): Tibu's panels
  use its look as a class (`.tibu-card`).
- **`AdminDataTable` with sorting and paging on the server** (`onSort`,
  Laravel's paginator) and without its own search box: Tibu's lists do all
  three on the server (`Ui/DashboardTable.jsx` draws the kit's table look).
- **`EmptyState` taking an action node** (a link), not only `{ label, onClick }`.
- **Link actions (`href`) in `AdminFloatingToolbar`**: `Ui/UnifiedToolbar.jsx`
  visits them itself.
- **`NotificationsBell` fed with items** (not only polled through `api`), with
  its own title, icon and a "view all" link: `Shell/InboxMenu.jsx` draws the
  bell's panel for this and answers its `api` from the page props.
- **`AuthProvider` for an Inertia session**: the user comes with the page and
  signing out is a visit; Tibu passes an `api` that posts to its sign-out.
- **Sign-in pages for a form-post sign-in** (Inertia, Laravel's own
  controllers), and an "email or username" field in `SignInPage`: Tibu builds
  its pages from `AuthLayout` and its fields instead. Also a select and a
  checkbox in the `AuthField` look (Tibu's `AuthSelect`, `AuthCheck`).
- Add Tibu to the kit's list of consumers and its consumers' CI.

## The kit's page layout (dashboard 0.36, ui and site 0.17)

The pages moved onto the kit's compact `AdminPageLayout`, centrally: see "The page" in `docs/FRONTEND.md`.
`FormSectionNav` gave way to the kit's side panel, the "jump to" button to the kit's search window, the
search card to the toolbar's search field, and `StatusBadge`'s chips to the kit's `Badge`. The theme sets
`controls: 'pill'`.
