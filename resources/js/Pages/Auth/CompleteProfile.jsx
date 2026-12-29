import { AuthField, AuthSubmit } from '@okjt/dashboard';
import AuthLayout, { AUTH_LINK, AuthCheck, AuthSelect } from '@/Layouts/AuthLayout';
import { Head, useForm } from '@inertiajs/react';

/** After a first Google sign-in: the details Google doesn't give. */
export default function CompleteProfile({ google_user }) {
    const { data, setData, post, processing, errors } = useForm({
        first_name: google_user.first_name || '',
        last_name: google_user.last_name || '',
        gender: '',
        date_of_birth: '',
        phone: '',
        terms: false,
    });

    const onHandleChange = (event) => {
        const { name, value, type, checked } = event.target;
        setData(name, type === 'checkbox' ? checked : value);
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('auth.google.store-profile'));
    };

    const field = (name, label, props = {}) => (
        <AuthField
            id={name}
            name={name}
            label={label}
            value={data[name]}
            onChange={onHandleChange}
            error={errors[name]}
            required
            {...props}
        />
    );

    return (
        <AuthLayout
            title={`Almost there, ${google_user.first_name}`}
            subtitle={
                <>
                    Your Google account (<strong className="text-body">{google_user.email}</strong>) is connected. A few
                    more details and you're in.
                </>
            }
            image="/assets/img/auth/patient-auth-image.jpg"
            tagline="Welcome"
            text="Expert care for every stage of your life."
        >
            <Head title="Complete your profile" />

            <form onSubmit={submit} className="space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {field('first_name', 'First name', { autoComplete: 'given-name' })}
                    {field('last_name', 'Last name', { autoComplete: 'family-name' })}
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', placeholder: 'e.g. +254 700 000000' })}
                    <AuthSelect
                        id="gender"
                        name="gender"
                        label="Gender"
                        value={data.gender}
                        onChange={onHandleChange}
                        error={errors.gender}
                        required
                    >
                        <option value="">Choose</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="other">Other</option>
                    </AuthSelect>
                </div>
                {field('date_of_birth', 'Date of birth', { type: 'date', autoComplete: 'bday' })}
                <AuthCheck
                    id="terms"
                    name="terms"
                    checked={data.terms}
                    onChange={onHandleChange}
                    error={errors.terms}
                    required
                >
                    I agree to the{' '}
                    <a href={route('terms-of-service')} target="_blank" rel="noopener" className={AUTH_LINK}>
                        terms of service
                    </a>{' '}
                    and the{' '}
                    <a href={route('privacy-policy')} target="_blank" rel="noopener" className={AUTH_LINK}>
                        privacy policy
                    </a>
                </AuthCheck>
                <div className="pt-2">
                    <AuthSubmit loading={processing}>{processing ? 'Saving…' : 'Complete my registration'}</AuthSubmit>
                </div>
            </form>
        </AuthLayout>
    );
}

CompleteProfile.layout = AuthLayout.persistent;
