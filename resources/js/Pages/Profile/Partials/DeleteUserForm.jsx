import { useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { DangerButton } from '@/Ui/Buttons';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import TextInput from '@/Ui/TextInput';
import DashboardPanel from '@/Ui/DashboardPanel';
import Notice from '@/Ui/Notice';
import Icon from '@/Ui/Icon';

export default function DeleteUserForm({ className = '' }) {
    const [confirmingUserDeletion, setConfirmingUserDeletion] = useState(false);
    const passwordInput = useRef();

    const {
        data,
        setData,
        delete: destroy,
        processing,
        reset,
        errors,
        clearErrors,
    } = useForm({
        password: '',
    });

    const deleteUser = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        setConfirmingUserDeletion(false);
        clearErrors();
        reset();
    };

    return (
        <DashboardPanel
            title="Delete account"
            icon="user-times"
            headerVariant="section"
            iconClassName="text-red-700"
            className={`border border-red-100 ${className}`.trim()}
            bodyClassName="p-4"
        >
            <Notice tone="danger" title="Permanent action" className="mb-6">
                Deleting your account removes your profile, files, and associated data permanently. This cannot be
                undone.
            </Notice>

            <DangerButton onClick={() => setConfirmingUserDeletion(true)}>
                <Icon name="trash-alt" className="mr-2" />
                Delete my account
            </DangerButton>

            <Modal show={confirmingUserDeletion} onClose={closeModal} maxWidth="lg">
                <form onSubmit={deleteUser}>
                    <ModalHeader
                        title="Delete your account?"
                        subtitle="This permanently deletes your account and everything linked to it. Enter your password to confirm."
                        icon="triangle-exclamation"
                        onClose={closeModal}
                    />
                    <ModalBody>
                        <FormField label="Password" htmlFor="password" error={errors.password} className="">
                            <TextInput
                                id="password"
                                type="password"
                                name="password"
                                ref={passwordInput}
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                isFocused
                                placeholder="Your current password"
                            />
                        </FormField>
                    </ModalBody>
                    <ModalFooter>
                        <FormActions
                            submitLabel="Delete permanently"
                            tone="danger"
                            processing={processing}
                            onCancel={closeModal}
                        />
                    </ModalFooter>
                </form>
            </Modal>
        </DashboardPanel>
    );
}
