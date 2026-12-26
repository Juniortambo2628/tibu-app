import { useMemo } from 'react';
import { SiteLayout, SiteProvider } from '@okjt/site';
import { Database, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useBrand } from '@/Utils/useFacility';
import SiteRouter from './SiteRouter';
import { usePhotos } from './photos';
import { useSeo } from './seo';

const TITLE = 'Tibu: hospital management for every facility, connected';
const DESCRIPTION =
    'Patient records, appointments, lab, pharmacy, billing and telehealth, run by each hospital, clinic and health centre on its own secure system.';

/**
 * The Tibu platform website's settings for the OKJT kit (@okjt/site): brand,
 * navigation, footer and SEO. Every platform page (resources/js/Pages/Central)
 * is drawn inside <PlatformSite>.
 */
export function platformSite(seo, brand = {}) {
    return {
        // The lockups' paths come from the shared `brand` prop (App\Support\TibuBrand).
        brand: { name: 'Tibu', logo: brand.lockup ?? {} },
        linkHover: 'dot',
        nav: [
            { to: '/#why', label: 'Why Tibu' },
            { to: '/#modules', label: 'Modules' },
            { to: '/#facilities', label: 'Facilities' },
            { to: '/#privacy', label: 'Privacy' },
        ],
        // The platform has no sign-in of its own: staff sign in at their facility.
        useAccount: () => ({ signedIn: false }),
        accountLinks: {
            signIn: { to: '/#sign-in', label: 'Staff sign-in' },
            signUp: { to: '/get-started', label: 'Get started' },
            home: { to: '/#sign-in', label: 'Staff sign-in' },
        },
        usePhotos,
        usePlaces: () => (place) => ({ footer: 'team' })[place],
        media: {},
        footer: {
            about: 'Hospital management for every facility, connected. Each facility on its own secure system.',
            columns: [
                {
                    title: 'Tibu',
                    links: [
                        { to: '/#why', label: 'Why Tibu' },
                        { to: '/#modules', label: 'Modules' },
                        { to: '/#facilities', label: "Who it's for" },
                        { to: '/#privacy', label: 'Privacy & security' },
                    ],
                },
                {
                    title: 'Facilities',
                    links: [
                        { to: '/get-started', label: 'Get started' },
                        { to: '/#how', label: 'How it works' },
                        { to: '/#sign-in', label: 'Staff sign-in' },
                    ],
                },
            ],
            promises: [
                { icon: Database, text: 'Each facility on its own database' },
                { icon: ShieldCheck, text: 'Records shared only with consent' },
                { icon: LockKeyhole, text: 'Passkeys and two-step sign-in' },
            ],
            cta: {
                place: 'footer',
                eyebrow: 'Get started',
                title: 'Bring your facility onto Tibu',
                text: 'Two minutes, no payment details. Start setting up straight away; full access follows once your required documents are approved.',
                primary: { to: '/get-started', label: 'Get started' },
                secondary: { to: '/#sign-in', label: 'Staff sign-in' },
            },
            watermark: 'tibu.',
            copyright: 'Tibu',
            madeBy: {
                label: 'Built by',
                name: 'OKJ Technologies',
                href: 'https://okjtech.co.ke',
                logo: '/assets/img/OKJTechLogo-White_Transparent.png',
            },
        },
        seo: {
            origin: typeof window === 'undefined' ? '' : window.location.origin,
            siteName: 'Tibu',
            locale: 'en_KE',
            defaultTitle: TITLE,
            defaultDescription: DESCRIPTION,
            // Each page names its own title and description (the `seo` prop),
            // the same ones resources/views/site.blade.php writes on the server.
            resolve: () => seo,
        },
    };
}

/**
 * The frame of a platform page: the kit's nav, page and footer. `overlay`
 * puts the nav over a full-bleed hero; `cta={false}` drops the footer's call
 * to action. Use it as the page's persistent layout:
 *
 *   Home.layout = (page) => <PlatformSite overlay>{page}</PlatformSite>;
 */
export default function PlatformSite({ overlay = false, cta = true, children }) {
    const seo = useSeo('Tibu', TITLE);
    const brand = useBrand();
    const site = useMemo(() => platformSite(seo, brand), [seo, brand]);

    return (
        <SiteRouter>
            <SiteProvider site={site}>
                <SiteLayout overlay={overlay} cta={cta}>
                    {children}
                </SiteLayout>
            </SiteProvider>
        </SiteRouter>
    );
}
