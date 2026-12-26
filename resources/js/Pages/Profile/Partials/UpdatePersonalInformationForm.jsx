import { useForm, usePage, Link } from '@inertiajs/react';
import { BUTTON_SM, PrimaryButton } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import FormField from '@/Ui/FormField';
import DashboardPanel from '@/Ui/DashboardPanel';
import TextArea from '@/Ui/TextArea';
import Notice from '@/Ui/Notice';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';

export default function UpdatePersonalInformationForm({ mustVerifyEmail, status, className = '' }) {
    const user = usePage().props.auth.user;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        phone: user.phone || '',
        gender: user.gender || '',
        date_of_birth: user.date_of_birth || '',
        address: user.address || '',
    });

    const submit = (e) => {
        e.preventDefault();
        patch(route('profile.update'), { preserveScroll: true });
    };

    return (
        <DashboardPanel
            title="Personal details"
            icon="user"
            headerVariant="gradient"
            className={className}
            bodyClassName="p-4"
        >
            <p className="text-muted text-sm mb-6">
                Keep your personal information up to date for accurate clinical records and communications.
            </p>

            {mustVerifyEmail && user.email_verified_at === null && (
                <Notice tone="warning" title="Email verification required" className="mb-6">
                    <p className="mb-2">Your email address is not verified. Check your inbox or request a new link.</p>
                    <Link href={route('verification.send')} method="post" as="button" className={BUTTON_SM}>
                        Resend verification email
                    </Link>
                    {status === 'verification-link-sent' && (
                        <p className="mb-0 mt-2 text-xs font-semibold text-emerald-700">
                            A new verification link has been sent.
                        </p>
                    )}
                </Notice>
            )}

            <form onSubmit={submit}>
                <div className="tibu-row gap-6">
                    <FormField
                        htmlFor="first_name"
                        label="First name"
                        error={errors.first_name}
                        required
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="first_name"
                            value={data.first_name}
                            onChange={(e) => setData('first_name', e.target.value)}
                            required
                        />
                    </FormField>

                    <FormField
                        htmlFor="last_name"
                        label="Last name"
                        error={errors.last_name}
                        required
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="last_name"
                            value={data.last_name}
                            onChange={(e) => setData('last_name', e.target.value)}
                            required
                        />
                    </FormField>

                    <FormField
                        htmlFor="email"
                        label="Email address"
                        error={errors.email}
                        required
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="email"
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            required
                        />
                    </FormField>

                    <FormField
                        htmlFor="phone"
                        label="Phone number"
                        error={errors.phone}
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="phone"
                            value={data.phone}
                            onChange={(e) => setData('phone', e.target.value)}
                            placeholder="+254 …"
                        />
                    </FormField>

                    <FormField
                        htmlFor="gender"
                        label="Gender"
                        error={errors.gender}
                        className="col-span-12 md:col-span-6"
                    >
                        <FormSelect
                            id="gender"
                            placeholder={null}
                            value={data.gender}
                            onChange={(e) => setData('gender', e.target.value)}
                        >
                            <option value="">Select gender</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                        </FormSelect>
                    </FormField>

                    <FormField
                        htmlFor="date_of_birth"
                        label="Date of birth"
                        error={errors.date_of_birth}
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="date_of_birth"
                            type="date"
                            value={data.date_of_birth}
                            onChange={(e) => setData('date_of_birth', e.target.value)}
                        />
                    </FormField>

                    <FormField htmlFor="address" label="Home address" error={errors.address} className="col-span-12">
                        <TextArea
                            id="address"
                            rows={3}
                            value={data.address}
                            onChange={(e) => setData('address', e.target.value)}
                            placeholder="Street, city, region"
                        />
                    </FormField>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-6 mt-2 border-t border-tone-100">
                    <PrimaryButton disabled={processing}>{processing ? 'Saving…' : 'Save changes'}</PrimaryButton>
                    {recentlySuccessful && (
                        <span className="text-emerald-700 text-xs font-semibold">
                            <Icon name="check-circle" className="mr-1" />
                            Saved successfully
                        </span>
                    )}
                </div>
            </form>
        </DashboardPanel>
    );
}
