import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const TONES = {
    info: { box: 'bg-sky-50 text-sky-900', icon: 'circle-info' },
    success: { box: 'bg-emerald-50 text-emerald-900', icon: 'circle-check' },
    warning: { box: 'bg-amber-50 text-amber-900', icon: 'triangle-exclamation' },
    danger: { box: 'bg-red-50 text-red-900', icon: 'circle-exclamation' },
};

/**
 * A message on a page: what happened, or what to know before going on.
 * `tone` is info, success, warning or danger; a danger notice is announced
 * at once (role="alert"), the others politely (role="status"). `title` is
 * an optional bold first line, `icon` replaces the tone's.
 */
export default function Notice({ tone = 'info', title, icon, className = '', children }) {
    const look = TONES[tone] ?? TONES.info;
    return (
        <div
            role={tone === 'danger' ? 'alert' : 'status'}
            className={cx('flex items-start gap-3 rounded-2xl px-4 py-3 text-sm', look.box, className)}
        >
            <Icon name={icon || look.icon} className="mt-0.5" />
            <div className="min-w-0 flex-1">
                {title && <strong className="block font-semibold">{title}</strong>}
                {children}
            </div>
        </div>
    );
}
