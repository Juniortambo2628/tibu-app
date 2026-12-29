# Frontend conventions

Tibu is built on the **OKJT kit**, like every OKJ Technologies platform:
`@okjt/site` for websites, `@okjt/dashboard` for dashboards, `@okjt/ui` for
shared pieces and `@okjt/inertia` to drive the kit's links with Inertia. Its
theme is `okjt.config.js` (run `npx okjt-theme --out resources/css/okjt-theme.css`
after changing it; `--check-contrast` checks the colour pairs).

| Part | Rendered by | Frame |
|---|---|---|
| Tibu website (`/`, `/get-started`) | `resources/js/Pages/Central`, entry `site.jsx` | `@okjt/site` (`Site/PlatformSite.jsx`) |
| A facility's website (`/f/{facility}`, `/blogs`, policies) | `resources/js/Pages/Website`, entry `site.jsx` | `@okjt/site` (`Site/FacilitySite.jsx`) |
| Facility app (`/f/{facility}/…`) | `resources/js/Pages`, entry `app.jsx` | `@okjt/dashboard` (`Shell/DashboardFrame.jsx`) |
| Control plane (`/control`) | `resources/js/Pages/Control`, entry `app.jsx` | `@okjt/dashboard` (`Shell/DashboardFrame.jsx`) |

How Tibu moved onto the kit: see
`docs/projects/OKJT_KIT_MIGRATION.md`.

## Websites and dashboards are two apps

Website pages (`App\Support\SitePages`) use the `site` root view
(`resources/views/site.blade.php`, `site.jsx`, `site.css`). Every other page uses `app` (`app.blade.php`, `app.jsx`,
`app.css`). The Inertia asset version ends in `:site` or `:app`, so a link from
one to the other is a full page load, never a page drawn with the wrong styles.

A website page passes an `seo` prop (`title`, `description`, `index`): the
server writes the title and description into the page for search engines and
link previews, and the kit's `<Seo>` keeps them current. `index: false` adds
`noindex` (form steps, search results).

The kit's links are react-router links: `Site/SiteRouter.jsx` turns them into
Inertia visits, with a `basename` so a facility's "/" is `/f/{facility}`.

## Design system

- **Theme** — `okjt.config.js` → `resources/css/okjt-theme.css`: brand pink,
  warm neutrals and Source Sans 3 (self-hosted), as Tailwind theme colours
  (`text-ink`, `bg-tint`, `text-accent`, `border-tone-100` …). The website
  (`site.css`) and the dashboards (`app.css`) both import it; change a value
  there and it changes everywhere. A facility's brand colour overrides the
  accent at run time (`FacilityBranding::brandCss`).
- **Forms, dialogs and views share one look**: the kit's fields, selects and
  buttons through the shared pieces below (`TextInput`, `FormSelect`,
  `PrimaryButton`, `BUTTON_SM` …). Don't restyle a field or button on a page.
- **Never upper case** in Tibu's own words. Card heads are **Title Case** —
  `DashboardCardHeader` applies `titleCase()` — and every other heading, label,
  button and menu item is sentence case, written that way in the source. Table
  column heads are one exception; the kit's own eyebrows and pill buttons,
  which are upper case by design on every OKJT platform, are the other.
- **Icons** — `<Icon name="calendar-check" />` (`Ui/Icon.jsx`, lucide-react
  underneath), as tall as the text around it; shared pieces take the name as
  their `icon` prop. Add a name to `Icon`'s map before using it (a test
  checks).
- **Tailwind and the kit only.** Every page and piece in `resources/js` uses
  Tailwind with the theme's colours, never hex codes. `scripts/css-classes.mjs`
  (run by the Vitest suite) checks that Tailwind generates every class name,
  or a stylesheet defines it, so a misspelt utility fails the tests. Build a
  class from whole names (`cx(…)`, constants), never from fragments.

### The page

Every dashboard page is laid out by `Shell/PageFrame.jsx` (both layouts use it), on the kit's compact
`AdminPageLayout`, so Tibu looks like the other OKJT dashboards and gets the kit's changes to them:

- the title and breadcrumbs, with the page's figures beside them;
- **one card** that fits the window: only its inside scrolls (on small screens the page scrolls);
- for a page of two or more panels, the kit's **Sections** list on the right (chips on a phone). It
  scrolls to a panel; every panel stays on the page, so a form keeps its fields and their validation;
- the floating toolbar, with the page's search first.

Pages don't ask for any of this: they write the pieces below, which find the frame (`Shell/page.js`).
The first `StatCardGrid` gives its first four figures to the header; a `DashboardPanel` straight on the page
is a part of the card and a section (`navLabel` shortens its name); a page that is one panel fills the
card, its `PaginationFooter` always in view; `DashboardSearch` appears on the toolbar. A card a page draws
itself becomes a section with `data-nav-section` and `data-nav-icon`. `bare` on `AuthenticatedLayout` is for a page that
draws its own card (messages). With the Sections list beside it the card is narrower than the window: split
columns at `2xl:` rather than `lg:` when they would be tight.

The top bar's search window (Ctrl K) is the kit's `shell.search`: the pages in the person's menu, and patients
for staff who may see them.

### Shared pieces

Built on the kit, in `resources/js/Ui/` (import from `@/Ui/…`):

| Need | Use |
|---|---|
| Page title, breadcrumbs | `PageHeader` (the kit's `AdminPageHero`; `description` under the title); the page frame draws it from `headerTitle` / `headerDescription` |
| Page actions, filters, list/grid, bulk actions | `UnifiedToolbar` (the kit's `AdminFloatingToolbar`: `actions`, `filterGroups`, `viewMode`, `bulkActions` with `selectionCount`; one action is the accent: a coloured one, or else the last without a `color`) |
| Shortcuts on a dashboard | `QuickActionCard` |
| Figures | `StatCardGrid` (the kit's `AdminSummaryCards` beside the title; the rest as tiles) |
| Titled card / panel | `DashboardPanel` (`FormSection` for form groups); both take `description` |
| List of records | `DashboardTable` / `RegistryTablePanel` (the kit's table look; server sorting and paging, `PaginationFooter` is the kit's `AdminPagination`) |
| Row menu | `TableActions` (the kit's `ContextMenu`) |
| Nothing to show | `EmptyState` (also `DashboardTable`'s `emptyMessage` / `emptyIcon` / `emptyAction`) |
| Table cell text | `TableCells` (`TableCellPrimary`, `TableCellSub`, `TableCellStack`, `RefBadge` …), `PatientTableCell` (name and ID) |
| Workflow status | `StatusBadge` (the kit's `Badge`; `PriorityBadge` for a priority) |
| Any other small label | `Tag` (`tone`: brand, success, warning, danger, info, neutral, purple) |
| Label / value details | `FactList` (`variant="compact"` for side panels) |
| Form controls | `FormField` (`label`, `hint`, `error`), `TextInput` and `FormSelect` (the kit's `AdminInput` / `AdminSelect`), `TextArea` (the kit's `AdminTextarea`), `DashboardSelect` (searchable or async; `onAddNew` adds a last option; `invalid` marks it in error; `aria-label` names it, as a `<label htmlFor>` cannot reach a combobox) |
| A message on the page (saved, failed, read this first) | `Notice` (`tone`: info, success, warning, danger; `title`) |
| A record's short facts, two to a row | `MetaGrid` (`items`: [label, value] pairs; falsy entries are skipped) |
| A titled block of free text from a record (notes, an allergy) | `Note` (`title`; `alert` draws it in red) |
| A list's search | `DashboardSearch` (`placeholder`, `value`, `onChange`, `onSubmit`, run when the typing pauses); it draws on the toolbar |
| A person's picture or initials | `UserAvatar` (`size` xs to 2xl, `showStatus`) |
| Actions at the foot of a grid card | `GridCardActions` |
| A checkbox or an on/off switch | `Checkbox` (`label`, `asSwitch`) |
| A bordered group of fields inside a form or dialog | `FieldGroup` (`title`, `description`) |
| Form buttons | `FormActions` (`submitLabel`, `cancelHref` or `onCancel`, extra buttons as children; `bar` at the end of a page, `divided` at the end of a card); single buttons from `Ui/Buttons` (`PrimaryButton`, `SecondaryButton`, `DangerButton`: the kit's `buttonClass`) |
| Dialog | `Modal` built from `ModalHeader` (title, subtitle, close), `ModalBody`, `ModalFooter` + `FormActions`; `InfoModal` for a tabbed record view (the kit's look; both keep focus inside) |
| Void with a reason | `VoidDialog` |
**Create and Edit share one form.** Put the form in the module's `Partials/`
(`Partials/PatientForm.jsx`, `Partials/UserForm.jsx`, …), taking the record or
`null`; `Create.jsx` and `Edit.jsx` are thin wrappers that set the persistent
layout.

### Guards

`resources/js/__tests__/uiConventions.test.js` fails the build on:
`confirm()`, hex colours, icon-only buttons without an `aria-label`, an
`@source` in `app.css` that doesn't cover `resources/js`, and class names
neither Tailwind nor a stylesheet defines (`scripts/css-classes.mjs`: a typo
like `text-acent`). CI runs ESLint with `--max-warnings 0`.

## Persistent layouts

A layout is split into a **shell** (mounted once) and a thin per-page part.
`DashboardFrame` (`resources/js/Shell/DashboardFrame.jsx`) is the one
dashboard frame — the kit's sidebar and top bar, toasts, content area — used by
both apps with their own logo, menu (icon names, `Ui/Icon`) and top-bar
widgets; counts on menu items become the kit's badges. The top bar ends with
the kit's `AccountMenu` (`account`: profile links, sign-out); the facility
app's messages and notifications are the kit's `NotificationsBell` drawn by
`Shell/InboxMenu.jsx`, fed from the page props (`auth.recent_messages`,
`auth.notifications`) rather than fetched:

- `AuthenticatedLayout` — facility app (menu by role and permission);
- `ControlLayout` — control plane (Facilities, Requests with a waiting badge, Billing);
- `AuthLayout` — the sign-in pages (patient, staff and control plane, password reset,
  two-step codes): the kit's `AuthLayout` frame with its `AuthField`, `AuthSubmit`,
  `AuthError` and `TwoFactorForm`, posting to Tibu's routes with `useForm`.

Every page that renders one of them also declares it as its persistent layout:

```jsx
export default function Index(props) {
    return <ControlLayout title="Facilities">…</ControlLayout>;
}

Index.layout = ControlLayout.persistent;
```

A Vitest check (`resources/js/__tests__/persistentLayouts.test.js`) fails if a
page forgets it. To build another shell, use `definePersistentLayout(Shell, { bodyClass })`
from `resources/js/Layouts/persistent.jsx`; per-page areas of a shell (like the
picture beside the sign-in form) use `<Slot>` / `<Fill>` from the same file.

## The Tibu logo

The official files are named once, in `App\Support\TibuBrand`: the mark (white
emblem on the pink square, SVG), the emblem alone (white, for dark or pink
backgrounds), a PNG of the mark for email and app icons, and the brand colour.
Use:

- Blade: `<x-tibu-logo />` (mark + wordmark), `variant="mark"` or `variant="emblem"`,
  and `<x-tibu-favicon />` in `<head>`;
- the website's lockups (mark + "Tibu" wordmark, light and dark): `useBrand().lockup`;
- React: `<TibuLogo />` (same variants), `useBrand()` from `@/Utils/useFacility`,
  or `<FacilityLogo />`, which shows the facility's own logo and falls back to Tibu's;
- Email: the mail header shows the facility's logo, or the Tibu mark as PNG.

`tests/Feature/Platform/BrandTest.php` fails if a logo path is written anywhere else.
