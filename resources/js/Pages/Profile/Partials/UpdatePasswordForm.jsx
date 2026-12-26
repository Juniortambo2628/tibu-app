import { useRef } from 'react';
import { useForm } from '@inertiajs/react';
import { PrimaryButton } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import FormField from '@/Ui/FormField';
import DashboardPanel from '@/Ui/DashboardPanel';
import Icon from '@/Ui/Icon';

export default function UpdatePasswordForm({ className = '' }) {
    const passwordInput = useRef();
    const currentPasswordInput = useRef();

    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const updatePassword = (e) => {
        e.preventDefault();

        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (errs) => {
                if (errs.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }
                if (errs.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <DashboardPanel title="Security" icon="lock" headerVariant="gradient" className={className} bodyClassName="p-4">
            <p className="text-muted text-sm mb-6">
                Use a strong, unique password to protect your account and patient data.
            </p>

            <form onSubmit={updatePassword}>
                <div className="tibu-row gap-6">
                    <FormField
                        htmlFor="current_password"
                        label="Current password"
                        error={errors.current_password}
                        className="col-span-12"
                    >
                        <TextInput
                            id="current_password"
                            ref={currentPasswordInput}
                            value={data.current_password}
                            onChange={(e) => setData('current_password', e.target.value)}
                            type="password"
                            autoComplete="current-password"
                        />
                    </FormField>

                    <FormField
                        htmlFor="password"
                        label="New password"
                        error={errors.password}
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="password"
                            ref={passwordInput}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            type="password"
                            autoComplete="new-password"
                            placeholder="Minimum 8 characters"
                        />
                    </FormField>

                    <FormField
                        htmlFor="password_confirmation"
                        label="Confirm new password"
                        error={errors.password_confirmation}
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="password_confirmation"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            type="password"
                            autoComplete="new-password"
                        />
                    </FormField>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-6 mt-2 border-t border-tone-100">
                    <PrimaryButton disabled={processing}>{processing ? 'Updating…' : 'Update password'}</PrimaryButton>
                    {recentlySuccessful && (
                        <span className="text-emerald-700 text-xs font-semibold">
                            <Icon name="check-circle" className="mr-1" />
                            Password updated
                        </span>
                    )}
                </div>
            </form>
        </DashboardPanel>
    );
}
