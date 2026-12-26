import { createContext, useCallback, useContext, useRef, useState } from 'react';
import ConfirmDialog from '@/Ui/ConfirmDialog';

const ConfirmContext = createContext(null);

const DANGER_WORDS = /\b(delete|remove|discard|revoke|archive|void|offboard)\b/i;

/**
 * Mounts one ConfirmDialog for the whole app. Pages ask through
 * useConfirmAction() instead of the browser's confirm().
 */
export function ConfirmProvider({ children }) {
    const [request, setRequest] = useState(null);
    const resolver = useRef(null);

    const ask = useCallback((options) => {
        const opts = typeof options === 'string' ? { title: options } : options;
        resolver.current?.(false);
        return new Promise((resolve) => {
            resolver.current = resolve;
            setRequest(opts);
        });
    }, []);

    const settle = (answer) => {
        resolver.current?.(answer);
        resolver.current = null;
        setRequest(null);
    };

    const tone =
        request?.tone ?? (DANGER_WORDS.test(`${request?.title} ${request?.confirmLabel ?? ''}`) ? 'danger' : 'default');

    return (
        <ConfirmContext.Provider value={ask}>
            {children}
            <ConfirmDialog
                show={!!request}
                title={request?.title}
                message={request?.message}
                confirmLabel={request?.confirmLabel ?? 'Confirm'}
                cancelLabel={request?.cancelLabel}
                tone={tone}
                onConfirm={() => settle(true)}
                onClose={() => settle(false)}
            />
        </ConfirmContext.Provider>
    );
}

/**
 * Returns `confirmAction(options)`, a promise that resolves true when the
 * user confirms. Options are a question string, or
 * { title, message, confirmLabel, cancelLabel, tone: 'danger' | 'default' }.
 * Destructive wording (delete, remove, revoke…) defaults to the danger tone.
 *
 *   const confirmAction = useConfirmAction();
 *   if (await confirmAction({ title: 'Delete this note?', confirmLabel: 'Delete' })) router.delete(…);
 *
 * Outside a ConfirmProvider (e.g. in isolated component tests) it falls
 * back to the browser's confirm().
 */
export default function useConfirmAction() {
    const ask = useContext(ConfirmContext);
    return ask ?? ((options) => Promise.resolve(window.confirm(typeof options === 'string' ? options : options.title)));
}
