import { Fragment } from 'react';
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** The kit Modal's widths (@okjt/ui). */
const WIDTHS = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
    '6xl': 'max-w-6xl',
};

/**
 * The app's one dialog shell, drawn as the kit's Modal (@okjt/ui): a rounded
 * card over a dimmed, blurred backdrop. Escape and a click outside close it
 * (unless `closeable` is false), and focus stays inside while it is open:
 * the kit's own Modal doesn't trap focus yet, so this is headlessui's Dialog.
 * Build its inside from ModalHeader, ModalBody and ModalFooter (below), so
 * every dialog looks the same.
 *
 *   <Modal show={open} onClose={close} maxWidth="lg">
 *       <ModalHeader title="Add medicine" subtitle="…" icon="pills" onClose={close} />
 *       <form onSubmit={save}>
 *           <ModalBody>…fields…</ModalBody>
 *           <ModalFooter><FormActions submitLabel="Save" onCancel={close} /></ModalFooter>
 *       </form>
 *   </Modal>
 */
export default function Modal({ children, show = false, maxWidth = '2xl', closeable = true, onClose = () => {} }) {
    const close = () => {
        if (closeable) onClose();
    };

    const width = WIDTHS[maxWidth] ?? WIDTHS['2xl'];

    return (
        <Transition show={show} as={Fragment}>
            <Dialog as="div" className="relative z-[1060]" onClose={close}>
                <TransitionChild
                    as={Fragment}
                    enter="transition-opacity duration-150 ease-out motion-reduce:transition-none"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="transition-opacity duration-150 ease-in motion-reduce:transition-none"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
                </TransitionChild>

                <div className="fixed inset-0 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
                    <TransitionChild
                        as={Fragment}
                        enter="transition duration-150 ease-out motion-reduce:transition-none"
                        enterFrom="opacity-0 translate-y-2 scale-[0.98]"
                        enterTo="opacity-100 translate-y-0 scale-100"
                        leave="transition duration-150 ease-in motion-reduce:transition-none"
                        leaveFrom="opacity-100 translate-y-0 scale-100"
                        leaveTo="opacity-0 translate-y-2 scale-[0.98]"
                    >
                        <DialogPanel
                            className={cx(
                                'relative my-auto max-h-[88vh] w-full overflow-y-auto rounded-2xl bg-surface shadow-xl outline-none',
                                width,
                            )}
                        >
                            {children}
                        </DialogPanel>
                    </TransitionChild>
                </div>
            </Dialog>
        </Transition>
    );
}

/** The close button in a dialog's corner (the kit Modal's). */
export function ModalClose({ onClose, className = '' }) {
    return (
        <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={cx(
                'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-tone-400 transition-colors hover:bg-tone-100 hover:text-tone-700',
                className,
            )}
        >
            <Icon name="xmark" />
        </button>
    );
}

/** Title, optional subtitle and icon, and the close button. */
export function ModalHeader({ title, subtitle, icon, onClose, children }) {
    return (
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
            {icon && (
                <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"
                    aria-hidden="true"
                >
                    <Icon name={icon} />
                </span>
            )}
            <div className="min-w-0 flex-1">
                <DialogTitle as="h2" className="text-xl font-medium text-body">
                    {title}
                </DialogTitle>
                {subtitle && <p className="mt-1 text-sm text-soft">{subtitle}</p>}
                {children && <div>{children}</div>}
            </div>
            {onClose && <ModalClose onClose={onClose} className="-mr-2 -mt-1" />}
        </div>
    );
}

/** The dialog's content (fields, details). */
export function ModalBody({ children, className = '' }) {
    return <div className={cx('px-6 pb-6', className)}>{children}</div>;
}

/** The buttons, on a hairline: usually <FormActions />. */
export function ModalFooter({ children, className = '' }) {
    return (
        <div
            className={cx(
                'flex flex-wrap items-center justify-end gap-3 border-t border-tone-100 px-6 py-4',
                className,
            )}
        >
            <div className="contents">{children}</div>
        </div>
    );
}
