import FormActions from '@/Ui/FormActions';
import Modal, { ModalFooter, ModalHeader } from '@/Ui/Modal';

/**
 * Ask before doing something that can't be undone. One dialog for the whole
 * app: pass the question, the button label, and what to do on confirm.
 *
 *   <ConfirmDialog show={!!target} title="Offboard Lakeside?" message="…"
 *       confirmLabel="Offboard" tone="danger" processing={processing}
 *       onConfirm={offboard} onClose={() => setTarget(null)} />
 */
export default function ConfirmDialog({
    show,
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    tone = 'default',
    processing = false,
    onConfirm,
    onClose,
}) {
    return (
        <Modal show={show} onClose={onClose} maxWidth="md">
            <ModalHeader
                title={title}
                subtitle={message}
                icon={tone === 'danger' ? 'triangle-exclamation' : undefined}
                onClose={onClose}
            />
            <ModalFooter>
                <FormActions
                    submitLabel={confirmLabel}
                    cancelLabel={cancelLabel}
                    tone={tone === 'danger' ? 'danger' : 'primary'}
                    processing={processing}
                    onCancel={onClose}
                    onSubmit={onConfirm}
                />
            </ModalFooter>
        </Modal>
    );
}
