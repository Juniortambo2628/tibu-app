import { useEffect, useMemo } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { SiteLayout, SiteProvider } from '@okjt/site';
import { CalendarCheck, Cookie, HeartPulse, Scale, ShieldCheck } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';
import SiteRouter from './SiteRouter';
import { usePhotos } from './photos';
import { useSeo } from './seo';

/** When the policies below were last changed (shown on each of them). */
const POLICIES_UPDATED = '2026-04-14';

/** The facility's own photos, in the order the website uses them; stock photos until it adds some. */
export function facilityPhotos(cms = {}) {
    const slides = [cms.hero_slide_1, cms.hero_slide_2, cms.hero_slide_3, cms.hero_slide_4]
        .filter(Boolean)
        .map((path) => resolvePublicImageUrl(path));
    return {
        hero: slides.length ? slides : ['care', 'doctor'],
        about: cms.about_image ? resolvePublicImageUrl(cms.about_image) : 'office',
        footer: slides[0] ?? 'team',
    };
}

/** A service's own picture for the kit's FeatureExplorer ('group-{id}'), or a stock photo. */
function servicePhoto(services, place) {
    const index = services.findIndex((service) => `group-${service.id}` === place);
    const image = services[index]?.image_path;
    if (image) {
        return resolvePublicImageUrl(image);
    }
    return STOCK[Math.max(index, 0) % STOCK.length];
}

const STOCK = ['care', 'doctor', 'office', 'team'];

/** The path every facility page lives under (/f/{facility}), from Ziggy's current facility. */
export function facilityBase() {
    try {
        return new URL(route('welcome')).pathname.replace(/\/+$/, '') || '/';
    } catch {
        return '/';
    }
}

/**
 * A facility's website settings for the OKJT kit (@okjt/site), from the
 * shared `facility` prop (name, logo, contact details) and `website` prop
 * (the CMS settings and services; App\Support\FacilityWebsite).
 *
 * Links are written from the facility's home ("/" is /f/{facility}): see
 * SiteRouter's basename. Sign-in and the dashboard are dashboard pages, so
 * following those links is a full page load.
 */
export function facilitySite({ facility = {}, website = {}, signedIn = false, seo }) {
    const cms = website.cms ?? {};
    const services = website.services ?? [];
    const photos = facilityPhotos(cms);
    const name = facility.name || 'Our facility';
    const logo = facility.logo_url;
    const address = facility.contact_address || cms.contact_address;
    const phone = facility.contact_phone || cms.contact_phone;
    const email = facility.contact_email || cms.contact_email;
    const social = [
        cms.instagram_url && { to: cms.instagram_url, label: 'Instagram' },
        cms.facebook_url && { to: cms.facebook_url, label: 'Facebook' },
        cms.linkedin_url && { to: cms.linkedin_url, label: 'LinkedIn' },
    ].filter(Boolean);

    return {
        brand: { name, logo: { light: logo, dark: logo } },
        linkHover: 'dot',
        nav: [
            { to: '/#about', label: 'About' },
            { to: '/#services', label: 'Services' },
            { to: '/blogs', label: 'Health journal' },
            { to: '/#contact', label: 'Contact' },
        ],
        useAccount: () => ({ signedIn }),
        accountLinks: {
            signIn: { to: '/login/patient', label: 'Patient portal' },
            signUp: { to: '/#appointment', label: 'Book a visit' },
            home: { to: '/dashboard', label: 'Dashboard' },
        },
        usePhotos,
        // 'hero', 'about', 'footer', and 'group-{id}' for each service's picture.
        usePlaces: () => (place) => photos[place] ?? servicePhoto(services, place),
        media: {},
        footer: {
            about:
                [address, phone, email].filter(Boolean).join(' · ') || 'Quality, compassionate care for our community.',
            columns: [
                {
                    title: 'Explore',
                    links: [
                        { to: '/#about', label: 'About us' },
                        { to: '/#services', label: 'Our services' },
                        { to: '/blogs', label: 'Health journal' },
                        { to: '/#contact', label: 'Contact' },
                    ],
                },
                {
                    title: 'Services',
                    links: (services.length
                        ? services.slice(0, 5).map((s) => s.title)
                        : ['Consultations', 'Laboratory', 'Pharmacy']
                    ).map((label) => ({ to: '/#services', label })),
                },
                {
                    title: 'Patients',
                    links: [
                        { to: '/#appointment', label: 'Book a visit' },
                        { to: '/login/patient', label: 'Patient portal' },
                        { to: '/login/staff', label: 'Staff sign-in' },
                        ...social,
                    ],
                },
            ],
            promises: [
                { icon: CalendarCheck, text: 'Book online, any time' },
                { icon: HeartPulse, text: 'Your records in one place' },
                { icon: ShieldCheck, text: 'Shared only with your consent' },
            ],
            cta: {
                place: 'footer',
                eyebrow: 'Appointments',
                title: `Book your visit to ${name}`,
                text: 'Choose a day and time that suits you, in person or by video. We will confirm by email.',
                primary: { to: '/#appointment', label: 'Book a visit' },
                secondary: { to: '/#contact', label: 'Contact us' },
            },
            watermark: name.split(' ')[0].toLowerCase(),
            copyright: name,
            madeBy: {
                label: 'On Tibu, built by',
                name: 'OKJ Technologies',
                href: 'https://okjtech.co.ke',
                logo: '/assets/img/OKJTechLogo-White_Transparent.png',
            },
        },
        legal: {
            lastUpdated: POLICIES_UPDATED,
            contact: email ? `Write to ${email}.` : 'Ask our front desk.',
            documents: [
                { to: '/privacy-policy', label: 'Privacy policy', icon: ShieldCheck },
                { to: '/cookie-policy', label: 'Cookie policy', icon: Cookie },
                { to: '/terms-of-service', label: 'Terms of service', icon: Scale },
            ],
            seeAlso: [
                { to: '/', label: 'Home' },
                { to: '/blogs', label: 'Health journal' },
            ],
        },
        seo: {
            origin: typeof window === 'undefined' ? '' : window.location.origin,
            siteName: name,
            locale: 'en_KE',
            defaultTitle: name,
            defaultDescription: cms.hero_subtitle || `${name}: quality, compassionate care.`,
            resolve: () => seo,
        },
    };
}

/** Toasts for redirects' one-time messages (->with('success', ...)), e.g. the newsletter. */
function FlashToasts() {
    const { flash } = usePage().props;
    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
    }, [flash?.success, flash?.error]);
    return (
        <Toaster
            position="top-right"
            toastOptions={{
                style: {
                    borderRadius: '1rem',
                    background: 'var(--color-ink)',
                    color: 'var(--color-surface)',
                    fontWeight: 600,
                },
            }}
        />
    );
}

/** Setup mode (Onboarding v2): only the facility's staff see the website until it is verified. */
function PreviewBanner() {
    return (
        <div
            role="status"
            className="fixed inset-x-0 bottom-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-ink px-4 py-3 text-center text-sm text-white"
        >
            <span>
                <strong>Preview.</strong> Only your staff can see this page. It goes public, with bookings and the
                contact form, once your facility is verified.
            </span>
            {/* The setup checklist is a dashboard page: a plain Inertia link (a full page load). */}
            <Link href={route('setup.index')} className="font-semibold text-accent-soft underline underline-offset-2">
                Back to setup
            </Link>
        </div>
    );
}

/**
 * The frame of a facility's website page: the kit's nav, page and footer in
 * the facility's name, logo and colour (FacilityBranding::brandCss sets the
 * accent). `overlay` puts the nav over a full-bleed hero; `bare` leaves the
 * frame to the page (the kit's LegalPage draws its own).
 *
 *   Home.layout = (page) => <FacilitySite overlay>{page}</FacilitySite>;
 */
export default function FacilitySite({ overlay = false, cta = true, bare = false, children }) {
    const { facility, website, auth } = usePage().props;
    const seo = useSeo(facility?.name || 'Tibu', facility?.name);
    const signedIn = Boolean(auth?.user);
    const site = useMemo(
        () => facilitySite({ facility: facility ?? {}, website: website ?? {}, signedIn, seo }),
        [facility, website, signedIn, seo],
    );
    const basename = useMemo(() => facilityBase(), []);

    return (
        <SiteRouter basename={basename}>
            <SiteProvider site={site}>
                {/* The facility's name beside its logo in the nav (see site.css). */}
                <div className="facility-site" style={{ '--facility-name': JSON.stringify(site.brand.name) }}>
                    <FlashToasts />
                    {bare ? (
                        children
                    ) : (
                        <SiteLayout overlay={overlay} cta={cta}>
                            {children}
                        </SiteLayout>
                    )}
                    {facility?.setup && <PreviewBanner />}
                </div>
            </SiteProvider>
        </SiteRouter>
    );
}
