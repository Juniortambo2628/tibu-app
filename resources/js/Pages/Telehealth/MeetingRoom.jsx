import { Head, Link } from '@inertiajs/react';
import { ExternalLink } from 'lucide-react';
import FacilityLogo from '@/Components/FacilityLogo';
import FacilityName from '@/Components/FacilityName';

/** A telehealth call: the Jitsi room full screen under a slim bar. */
export default function MeetingRoom({ meetingId, jitsiDomain, user }) {
    const roomUrl = `https://${jitsiDomain}/${meetingId}`;
    const embedUrl = `${roomUrl}#config.startWithAudioMuted=true&config.prejoinPageEnabled=false&interfaceConfig.DISABLE_JOIN_LEAVE_NOTIFICATIONS=true&interfaceConfig.SHOW_CHROME_EXTENSION_BANNER=false`;

    return (
        <div className="flex h-dvh flex-col bg-ink">
            <Head title={`Telehealth call ${meetingId}`} />

            <header className="flex min-h-12 items-center justify-between gap-4 border-b border-white/10 px-4 py-1.5">
                <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-white">
                    <FacilityLogo className="h-7 w-auto rounded-md bg-white p-0.5" />
                    <span>
                        <FacilityName /> telehealth
                    </span>
                </Link>
                <div className="flex items-center gap-3">
                    {user && (
                        <span className="hidden text-sm text-white/75 sm:inline">
                            {user.first_name} {user.last_name}
                        </span>
                    )}
                    <a
                        href={roomUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        Open in a new tab
                    </a>
                </div>
            </header>

            <div className="relative grow">
                <iframe
                    src={embedUrl}
                    allow="camera; microphone; fullscreen; display-capture; autoplay"
                    className="absolute inset-0 h-full w-full border-0"
                    title="Telehealth call"
                />
            </div>
        </div>
    );
}
