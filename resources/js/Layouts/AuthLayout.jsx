import { AuthLayout as KitAuthLayout } from '@okjt/dashboard';
import { InertiaRouter } from '@okjt/inertia';
import CookieBanner from '@/Components/CookieBanner';
import FacilityLogo from '@/Components/FacilityLogo';
import FacilityName from '@/Components/FacilityName';
import { definePersistentLayout } from '@/Layouts/persistent';

/** The sign-in pages' frame: the kit's links work through Inertia. Stays mounted between sign-in pages. */
function AuthShell({ children }) {
    return (
        <InertiaRouter>
            <div>{children}</div>
            <CookieBanner />
        </InertiaRouter>
    );
}

const authShell = definePersistentLayout(AuthShell);

/** The picture beside the form on wide screens, with the page's tagline over it. */
function Aside({ image, tagline, text }) {
    return (
        <aside className="relative hidden min-h-[36rem] overflow-hidden rounded-[1.5rem] bg-ink lg:block">
            <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-white">
                <p className="text-3xl font-semibold tracking-tight">{tagline}</p>
                {text && <p className="mt-2 text-base text-white/85">{text}</p>}
            </div>
        </aside>
    );
}

/**
 * A sign-in page: the OKJT kit's AuthLayout (@okjt/dashboard) with the
 * facility's logo, and its fields (AuthField, AuthSubmit, AuthError) inside.
 * The forms post to Tibu's own routes with Inertia's useForm.
 *
 *   title, subtitle   the heading above the form
 *   footer            under the form (a link to sign up or back to sign in)
 *   image, tagline, text   the picture beside the form on wide screens
 */
export default function AuthLayout({ title, subtitle, footer, image, tagline, text, children }) {
    return authShell.wrap(
        <KitAuthLayout
            title={title}
            subtitle={subtitle}
            brand={<FacilityLogo className="h-10 w-auto" />}
            backLabel="Home"
            aside={image ? <Aside image={image} tagline={tagline} text={text} /> : null}
            footer={
                <>
                    {footer}
                    <p className="mt-6 text-xs text-faint">
                        © {new Date().getFullYear()} <FacilityName />. All rights reserved.
                    </p>
                </>
            }
        >
            {children}
        </KitAuthLayout>,
    );
}

AuthLayout.persistent = authShell.layout;

/** A plain text link under a sign-in form. */
export const AUTH_LINK = 'font-semibold text-accent-strong hover:underline';

/** A one-time message above a sign-in form ("We have emailed your reset link"). */
export function AuthStatus({ children }) {
    if (!children) return null;
    return (
        <div
            role="status"
            className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm text-emerald-700"
        >
            {children}
        </div>
    );
}

/** A select drawn like the kit's AuthField. */
export function AuthSelect({ id, label, error, className = '', children, ...props }) {
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-2 block text-xs font-semibold text-body">
                {label}
            </label>
            <select
                id={id}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                className={`h-12 w-full rounded-full border bg-surface px-5 text-sm text-ink shadow-sm outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15 ${error ? 'border-red-300' : 'border-line'}`}
                {...props}
            >
                {children}
            </select>
            {error && (
                <div id={`${id}-error`} className="mt-1.5 pl-5 text-xs text-red-600">
                    {error}
                </div>
            )}
        </div>
    );
}

/** A checkbox with its label, as the kit's "Remember me". */
export function AuthCheck({ id, error, children, ...props }) {
    return (
        <div>
            <label htmlFor={id} className="flex cursor-pointer items-start gap-2 text-sm text-muted">
                <input
                    id={id}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-[var(--color-accent)]"
                    aria-invalid={error ? 'true' : undefined}
                    {...props}
                />
                <span>{children}</span>
            </label>
            {error && <div className="mt-1.5 text-xs text-red-600">{error}</div>}
        </div>
    );
}
