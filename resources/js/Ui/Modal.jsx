import { Fragment } from 'react';
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react';
import { DIALOG } from '@okjt/ui';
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
 * The app's one dialog shell, with the look every OKJT dialog shares (DIALOG,
 * @okjt/ui). Escape and a click outside close it (unless `closeable` is
 * false), and focus stays inside while it is open. It is headlessui's Dialog
 * and not the kit's Modal because most of Tibu's dialogs are a form around
 * both the fields and the buttons, which the kit's Modal draws apart.
 * Build its inside from ModalHeader, ModalBody and ModalFooter (below): the
 * body scrolls, the title and the buttons stay.
 *
 *   <Modal show={open} onClose={close} maxWidth="lg">
 *       <ModalHeader title="Add medicine" subtitle="…" onClose={close} />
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
                    <div className={cx('fixed inset-0', DIALOG.backdrop)} aria-hidden="true" />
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
                                'relative my-auto max-h-[88vh] w-full outline-none',
                                DIALOG.card,
                                DIALOG.corners,
                                '[&>form]:flex [&>form]:min-h-0 [&>form]:flex-1 [&>form]:flex-col',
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

/** Title, optional subtitle, and the close button. */
export function ModalHeader({ title, subtitle, onClose }) {
    return (
        <div className={DIALOG.header}>
            <div className="min-w-0 flex-1">
                <DialogTitle as="h2" className={DIALOG.title}>
                    {title}
                </DialogTitle>
                {subtitle && <p className={DIALOG.description}>{subtitle}</p>}
            </div>
            {onClose && (
                <button type="button" onClick={onClose} aria-label="Close" className={DIALOG.round}>
                    <Icon name="xmark" />
                </button>
            )}
        </div>
    );
}

/** The dialog's content (fields, details); it scrolls when it is long. */
export function ModalBody({ children, className = '' }) {
    return <div className={cx(DIALOG.body, className)}>{children}</div>;
}

/** The buttons, on a hairline: usually <FormActions />. */
export function ModalFooter({ children }) {
    return <div className={DIALOG.footer}>{children}</div>;
}
