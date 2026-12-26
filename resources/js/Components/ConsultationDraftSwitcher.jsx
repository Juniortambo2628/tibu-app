import { useState } from 'react';
import { Link } from '@inertiajs/react';
import FormActions from '@/Ui/FormActions';
import { BUTTON_ACCENT } from '@/Ui/Buttons';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { formatDateTime } from '@/Utils/dateUtils';
import Icon from '@/Ui/Icon';

export default function ConsultationDraftSwitcher({ drafts = [], isOpen: propIsOpen, onClose: propOnClose }) {
    const [internalIsOpen, setInternalIsOpen] = useState(false);

    const isOpen = propIsOpen !== undefined ? propIsOpen : internalIsOpen;
    const setIsOpen = propOnClose !== undefined ? propOnClose : setInternalIsOpen;

    if (!drafts || drafts.length === 0) return null;

    return (
        <>
            <Modal show={isOpen} onClose={() => setIsOpen(false)} maxWidth="md">
                <ModalHeader
                    title="Consultations in progress"
                    subtitle="Pick one up where you left it, or start a new one."
                    icon="layer-group"
                    onClose={() => setIsOpen(false)}
                />
                <ModalBody>
                    <ul className="divide-y divide-tone-100">
                        {drafts.map((draft) => (
                            <li key={draft.consultation_id}>
                                <Link
                                    href={route('consultations.edit', draft.consultation_id)}
                                    className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-tint"
                                >
                                    <span
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 font-semibold text-accent-strong"
                                        aria-hidden="true"
                                    >
                                        {draft.patient?.user?.first_name?.charAt(0) || 'P'}
                                    </span>
                                    <span className="min-w-0 grow">
                                        <span className="block font-semibold text-ink">
                                            {draft.patient?.user?.first_name} {draft.patient?.user?.last_name}
                                        </span>
                                        <span className="block text-xs text-muted">
                                            <PatientIdLabel id={draft.patient_id} className="mb-0" /> ·{' '}
                                            {formatDateTime(draft.updated_at || draft.consultation_date)}
                                        </span>
                                        {draft.chief_complaint && (
                                            <span className="mt-0.5 block truncate text-sm text-body">
                                                &ldquo;{draft.chief_complaint}&rdquo;
                                            </span>
                                        )}
                                    </span>
                                    <Icon name="chevron-right" className="shrink-0 text-xs text-muted" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </ModalBody>
                <ModalFooter>
                    <FormActions submitLabel={null} cancelLabel="Close" onCancel={() => setIsOpen(false)}>
                        <Link href={route('consultations.create')} className={BUTTON_ACCENT}>
                            <Icon name="plus" className="mr-2" />
                            New consultation
                        </Link>
                    </FormActions>
                </ModalFooter>
            </Modal>
        </>
    );
}
