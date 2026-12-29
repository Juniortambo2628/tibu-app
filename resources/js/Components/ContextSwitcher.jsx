import { useState, useEffect, useRef } from 'react';
import { Link, usePage } from '@inertiajs/react';
import axios from 'axios';
import { facilityUrl } from '@/Utils/facilityUrl';
import Icon from '@/Ui/Icon';

const ContextSwitcher = () => {
    const { url } = usePage();
    const [isOpen, setIsOpen] = useState(false);
    const [options, setOptions] = useState({ modules: [], subjects: [] });
    const [loading, setLoading] = useState(false);
    const widgetRef = useRef(null);

    const isDashboard =
        url.startsWith(facilityUrl('/dashboard')) ||
        url.startsWith(facilityUrl('/appointments')) ||
        url.startsWith(facilityUrl('/consultations')) ||
        url.startsWith(facilityUrl('/lab')) ||
        url.startsWith(facilityUrl('/patients')) ||
        url.startsWith(facilityUrl('/pharmacy')) ||
        url.startsWith('/billing');

    useEffect(() => {
        if (isOpen) {
            fetchContextOptions();
        }
    }, [isOpen, url]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (widgetRef.current && !widgetRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchContextOptions = async () => {
        setLoading(true);
        try {
            const response = await axios.get(route('api.context-switching'), { params: { current_url: url } });
            setOptions(response.data);
        } catch (error) {
            console.error('Failed to fetch context options', error);
        } finally {
            setLoading(false);
        }
    };

    if (!isDashboard) return null;

    const modules = [
        { name: 'Dashboard', icon: 'th-large', url: facilityUrl('/dashboard') },
        { name: 'Patients', icon: 'users', url: facilityUrl('/patients') },
        { name: 'Appointments', icon: 'calendar-alt', url: facilityUrl('/appointments') },
        { name: 'Consultations', icon: 'stethoscope', url: facilityUrl('/consultations') },
        { name: 'Pharmacy', icon: 'pills', url: facilityUrl('/pharmacy') },
        { name: 'Billing', icon: 'file-invoice-dollar', url: '/billing' },
    ];

    return (
        // On a phone it sits above the page toolbar, which is as wide as the screen.
        <div className="fixed right-4 bottom-28 z-[1060] sm:right-6 sm:bottom-6" ref={widgetRef}>
            {isOpen && (
                <div
                    id="context-switcher"
                    className="absolute bottom-full right-0 mb-3 max-h-[28rem] w-72 overflow-y-auto rounded-2xl border border-tone-100 bg-surface shadow-2xl"
                >
                    <div className="border-b border-tone-100 bg-tint px-4 py-3 text-sm font-semibold text-ink">
                        <Icon name="random" className="mr-2 text-accent" />
                        Jump to
                    </div>

                    {loading ? (
                        <div className="p-8 text-center text-muted" role="status">
                            <Icon name="spinner" className="animate-spin" />
                            <span className="sr-only">Loading</span>
                        </div>
                    ) : (
                        <div className="p-2">
                            <nav aria-label="Modules" className="grid grid-cols-3 gap-1">
                                {modules.map((mod) => (
                                    <Link
                                        key={mod.name}
                                        href={mod.url}
                                        aria-current={url === mod.url ? 'page' : undefined}
                                        className={`flex flex-col items-center gap-1 rounded-xl p-2 text-center text-xs font-medium text-body transition-colors hover:bg-tint ${url === mod.url ? 'bg-accent/10 text-accent-strong' : ''}`}
                                        onClick={() => setIsOpen(false)}
                                    >
                                        <Icon name={mod.icon} className="text-accent" />
                                        <span className="w-full truncate">{mod.name}</span>
                                    </Link>
                                ))}
                            </nav>

                            {options.subjects && options.subjects.length > 0 && (
                                <div className="mt-2 border-t border-tone-100 px-1 pt-3">
                                    <div className="mb-2 px-1 text-xs font-semibold text-muted">
                                        Switch {options.subject_type}
                                    </div>
                                    <ul className="space-y-1">
                                        {options.subjects.map((subject) => (
                                            <li key={subject.id}>
                                                <Link
                                                    href={subject.url}
                                                    aria-current={url === subject.url ? 'page' : undefined}
                                                    className={`flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-tint ${url === subject.url ? 'bg-tint' : ''}`}
                                                    onClick={() => setIsOpen(false)}
                                                >
                                                    <span
                                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent-strong"
                                                        aria-hidden="true"
                                                    >
                                                        {subject.initials}
                                                    </span>
                                                    <span className="min-w-0 grow">
                                                        <span className="block truncate text-sm font-semibold text-ink">
                                                            {subject.name}
                                                        </span>
                                                        <span className="block truncate text-xs text-muted">
                                                            {subject.subtext}
                                                        </span>
                                                    </span>
                                                    {url === subject.url && (
                                                        <Icon
                                                            name="check-circle"
                                                            className="text-xs text-emerald-700"
                                                        />
                                                    )}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
                aria-controls={isOpen ? 'context-switcher' : undefined}
                aria-label={isOpen ? 'Close the quick switcher' : 'Open the quick switcher'}
                className={`flex h-14 w-14 items-center justify-center rounded-full border shadow-lg transition-colors ${
                    isOpen
                        ? 'border-accent bg-accent text-white'
                        : 'border-tone-200 bg-surface text-ink hover:border-accent hover:bg-accent hover:text-white'
                }`}
            >
                <Icon name={isOpen ? 'times' : 'exchange-alt'} className="text-lg" />
            </button>
        </div>
    );
};

export default ContextSwitcher;
