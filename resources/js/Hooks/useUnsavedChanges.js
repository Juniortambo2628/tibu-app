import { useEffect, useRef } from 'react';
import { router } from '@inertiajs/react';
import useConfirmAction from '@/Hooks/useConfirmAction';

/**
 * Warn before leaving a form with unsaved edits: the browser's own prompt
 * on reload / tab close, and the app's confirm dialog on in-app links.
 * Pass useForm()'s `isDirty` and `data`. Form submissions (non-GET visits)
 * pass, and a successful save counts as clean until the data changes again.
 *
 * Returns `allowLeave()`: call it before navigating away yourself after a
 * save, so that navigation isn't questioned.
 */
export default function useUnsavedChanges(isDirty, data) {
    const confirmAction = useConfirmAction();
    const bypass = useRef(false);
    const savedSnapshot = useRef(null);
    const state = useRef({ isDirty, data });
    state.current = { isDirty, data };

    const hasUnsavedChanges = () =>
        state.current.isDirty &&
        (savedSnapshot.current === null || JSON.stringify(state.current.data) !== savedSnapshot.current);

    useEffect(() => {
        const onBeforeUnload = (e) => {
            if (bypass.current || !hasUnsavedChanges()) return;
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);

        // After a successful save (a non-GET visit), take the form's data as
        // the new baseline. Wait a tick so a reset() in the page's own
        // onSuccess is included.
        let submitting = false;
        const removeStart = router.on('start', (event) => {
            submitting = event.detail.visit.method !== 'get';
        });
        const removeSuccess = router.on('success', () => {
            if (!submitting || state.current.data === undefined) return;
            submitting = false;
            setTimeout(() => {
                savedSnapshot.current = JSON.stringify(state.current.data);
            }, 0);
        });

        const removeBefore = router.on('before', (event) => {
            const visit = event.detail.visit;
            // Only real page changes: not submits, prefetches, polling or partial reloads.
            if (bypass.current || visit.method !== 'get' || !hasUnsavedChanges()) return;
            if (visit.prefetch || visit.async || visit.only?.length || visit.except?.length) return;
            confirmAction({
                title: 'Leave without saving?',
                message: 'Your changes on this form will be lost.',
                confirmLabel: 'Discard changes',
                tone: 'danger',
            }).then((ok) => {
                if (!ok) return;
                bypass.current = true;
                router.visit(visit.url.href ?? visit.url, {
                    preserveScroll: visit.preserveScroll,
                    replace: visit.replace,
                    onFinish: () => (bypass.current = false),
                });
            });
            return false;
        });

        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            removeSuccess();
            removeStart();
            removeBefore();
        };
    }, []);

    return {
        allowLeave: () => {
            bypass.current = true;
        },
    };
}
