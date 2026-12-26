import { useState, useEffect } from 'react';
import { Link } from '@inertiajs/react';
import { BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

// The cookie policy belongs to a facility; outside one (e.g. the control plane) there is no banner.
const policyUrl = () => (route().has('cookie-policy') && route().params?.tenant ? route('cookie-policy') : null);

export default function CookieBanner() {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const consent = localStorage.getItem('cookie-consent');
        if (!consent) {
            const timer = setTimeout(() => {
                setIsVisible(true);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleAccept = () => {
        localStorage.setItem('cookie-consent', 'accepted');
        setIsVisible(false);
    };

    const handleNecessary = () => {
        localStorage.setItem('cookie-consent', 'necessary');
        setIsVisible(false);
    };

    if (!isVisible || !policyUrl()) return null;

    return (
        <div
            role="region"
            aria-label="Cookies"
            className="fixed inset-x-0 bottom-0 z-[10000] border-t border-tone-100 bg-surface/95 p-4 shadow-[0_-15px_50px_rgba(0,0,0,0.12)] backdrop-blur motion-safe:animate-[tibu-cookie-in_0.8s_cubic-bezier(0.16,1,0.3,1)]"
        >
            <div className="mx-auto flex max-w-6xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                    <div
                        className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent md:flex"
                        aria-hidden="true"
                    >
                        <Icon name="cookie-bite" className="text-[1.333em]" />
                    </div>
                    <div>
                        <p className="font-semibold text-ink">We value your privacy</p>
                        <p className="text-sm text-muted">
                            We use cookies to improve your visit and understand our traffic. "Accept all" agrees to all
                            of them; see our{' '}
                            <Link href={policyUrl()} className="font-semibold text-accent-strong hover:underline">
                                cookie policy
                            </Link>{' '}
                            for details.
                        </p>
                    </div>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                    <Link href={policyUrl()} className={BUTTON_SM}>
                        Settings
                    </Link>
                    <button type="button" onClick={handleNecessary} className={BUTTON_SM}>
                        Necessary only
                    </button>
                    <button type="button" onClick={handleAccept} className={BUTTON_ACCENT_SM}>
                        Accept all
                    </button>
                </div>
            </div>
        </div>
    );
}
