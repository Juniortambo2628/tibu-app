import { cx } from '@/Ui/tones';

const SIZES = {
    xs: 'h-6 w-6 text-[0.65rem]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
    xl: 'h-20 w-20 text-2xl',
    '2xl': 'h-28 w-28 text-4xl',
};

/** The same colour for the same person, from colours that keep white text readable. */
const COLOURS = [
    'bg-accent',
    'bg-sky-700',
    'bg-emerald-700',
    'bg-amber-700',
    'bg-indigo-600',
    'bg-violet-600',
    'bg-rose-700',
];

/**
 * A person's initial on a round colour, in the kit's look.
 *
 *   size        xs | sm | md | lg | xl | 2xl
 *   showStatus  a dot: green while the account is active
 */
export default function UserAvatar({ user, size = 'md', className = '', style = {}, showStatus = false }) {
    if (!user) return null;

    const initial = (user.first_name || user.name || user.username || 'U').charAt(0).toUpperCase();
    const colour = COLOURS[(user.user_id || initial.charCodeAt(0)) % COLOURS.length];
    const active = user.is_active || user.status === 'active';

    return (
        <span className={cx('relative inline-block shrink-0', SIZES[size] ?? SIZES.md, className)} style={style}>
            <span
                className={cx(
                    'flex h-full w-full select-none items-center justify-center rounded-full font-semibold text-white',
                    colour,
                )}
                aria-hidden="true"
            >
                {initial}
            </span>
            {showStatus && (
                <span
                    className={cx(
                        'absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white',
                        active ? 'bg-emerald-500' : 'bg-tone-300',
                    )}
                    title={active ? 'Active' : 'Inactive'}
                ></span>
            )}
        </span>
    );
}
