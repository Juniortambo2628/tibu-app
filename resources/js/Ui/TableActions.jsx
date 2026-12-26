import { useState } from 'react';
import { router } from '@inertiajs/react';
import { ContextMenu } from '@okjt/ui';
import Icon, { iconComponent } from '@/Ui/Icon';

/** A row action as the kit menu's item: links visit, buttons run. */
function menuItem(action) {
    if (action.isDivider) return { type: 'separator' };

    const run = () => {
        if (!action.href) return action.onClick?.();
        if (action.target === '_blank') return window.open(action.href, '_blank', 'noopener,noreferrer');
        return router.visit(action.href, { method: action.method || 'get' });
    };

    return {
        label: action.label,
        icon: action.icon ? iconComponent(action.icon) : undefined,
        danger: action.color === 'danger',
        onSelect: run,
    };
}

/**
 * A row's actions behind a three-dot button: the kit's ContextMenu (arrow
 * keys, Escape, focus back on the button).
 *
 * @param {Array} actions  { icon, label, onClick, href, method, color, isDivider, target }
 *     `as` is accepted for older callers; links that post (method: 'post')
 *     are Inertia visits either way.
 */
export default function TableActions({ actions = [] }) {
    const [position, setPosition] = useState(null);
    const valid = (actions || []).filter(Boolean);
    if (valid.length === 0) return null;

    const open = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        // Below the button, its right edge under the button's (the menu is 13rem).
        setPosition({ x: Math.max(8, rect.right - 208), y: rect.bottom + 4 });
    };

    return (
        <div className="flex justify-end">
            <button
                type="button"
                aria-label="Row actions"
                title="Actions"
                aria-haspopup="menu"
                aria-expanded={!!position}
                onClick={(event) => (position ? setPosition(null) : open(event))}
                className="grid h-8 w-8 place-items-center rounded-lg text-tone-500 transition-colors hover:bg-tone-100 hover:text-ink"
            >
                <Icon name="ellipsis-v" />
            </button>
            <ContextMenu position={position} items={valid.map(menuItem)} onClose={() => setPosition(null)} />
        </div>
    );
}
