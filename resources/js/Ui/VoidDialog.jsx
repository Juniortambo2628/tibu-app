import { AdminTextarea } from '@okjt/dashboard';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';

/**
 * Void a record with a reason (invoices, prescriptions, vitals): it's marked
 * void and kept for the audit trail. The reason is required.
 */
export default function VoidDialog({
    show,
    title,
    subtitle = "It's marked as void but kept for the audit trail.",
    reason,
    onReasonChange,
    placeholder,
    confirmLabel = 'Void',
    processing = false,
    onConfirm,
    onClose,
}) {
    return (
        <Modal show={show} onClose={onClose} maxWidth="lg">
            <ModalHeader title={title} subtitle={subtitle} icon="triangle-exclamation" onClose={onClose} />
            <ModalBody>
                <FormField label="Reason" htmlFor="void_reason" required className="">
                    <AdminTextarea
                        bare
                        id="void_reason"
                        rows={3}
                        className="bg-surface text-ink"
                        placeholder={placeholder}
                        value={reason}
                        onChange={(e) => onReasonChange(e.target.value)}
                        required
                    />
                </FormField>
            </ModalBody>
            <ModalFooter>
                <FormActions
                    submitLabel={confirmLabel}
                    tone="danger"
                    processing={processing}
                    disabled={!reason}
                    onSubmit={onConfirm}
                    onCancel={onClose}
                />
            </ModalFooter>
        </Modal>
    );
}
