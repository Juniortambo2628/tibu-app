import { AuthField, AuthSubmit } from '@okjt/dashboard';
import AuthLayout, { AUTH_LINK, AuthCheck, AuthSelect } from '@/Layouts/AuthLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import { useFacility } from '@/Utils/useFacility';
import Icon from '@/Ui/Icon';

const STEP_ONE = ['first_name', 'last_name', 'email', 'phone', 'gender'];

export default function Register() {
    const facility = useFacility();
    const { data, setData, post, processing, errors, reset } = useForm({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        date_of_birth: '',
        gender: '',
        blood_group: '',
        height: '',
        weight: '',
        address: '',
        username: '',
        password: '',
        password_confirmation: '',
        terms: false,
    });

    const [step, setStep] = useState(1);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const name = params.get('name');
        const email = params.get('email');
        const phone = params.get('phone');

        if (name) {
            const parts = name.trim().split(' ');
            setData((prev) => ({
                ...prev,
                first_name: parts[0] || '',
                last_name: parts.slice(1).join(' ') || '',
                email: email || prev.email,
                phone: phone || prev.phone,
            }));
        } else if (email || phone) {
            setData((prev) => ({
                ...prev,
                email: email || prev.email,
                phone: phone || prev.phone,
            }));
        }
    }, []);

    const onHandleChange = (event) => {
        const { name, value, type, checked } = event.target;
        setData(name, type === 'checkbox' ? checked : value);
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('register'), {
            // A mistake in the first step's fields shows there.
            onError: (errs) => STEP_ONE.some((name) => errs[name]) && setStep(1),
            onFinish: () => reset('password', 'password_confirmation'),
        });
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
            title="Create your account"
            subtitle={`Step ${step} of 2: ${step === 1 ? 'about you' : 'your sign-in details'}.`}
            image="/assets/img/auth/patient-auth-image.jpg"
            tagline={`Join ${facility.name || 'us'}`}
            text="Expert care for every stage of your life."
            footer={
                <p>
                    Already have an account?{' '}
                    <Link href={route('login.patient')} className={AUTH_LINK}>
                        Sign in
                    </Link>
                </p>
            }
        >
            <Head title="Create an account" />

            <div
                className="mb-6 h-1.5 overflow-hidden rounded-full bg-tone-100"
                role="progressbar"
                aria-label="Progress"
                aria-valuemin={1}
                aria-valuemax={2}
                aria-valuenow={step}
            >
                <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500"
                    style={{ width: step === 1 ? '50%' : '100%' }}
                />
            </div>

            <form onSubmit={submit} className="space-y-5">
                {step === 1 ? (
                    <>
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            {field('first_name', 'First name', { autoComplete: 'given-name', autoFocus: true })}
                            {field('last_name', 'Last name', { autoComplete: 'family-name' })}
                        </div>
                        {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}
                            <AuthSelect
                                id="gender"
                                name="gender"
                                label="Gender"
                                value={data.gender}
                                onChange={onHandleChange}
                                error={errors.gender}
                            >
                                <option value="">Choose</option>
                                <option value="female">Female</option>
                                <option value="male">Male</option>
                            </AuthSelect>
                        </div>
                        <div className="pt-2">
                            <button
                                type="button"
                                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-accent-dark via-accent-strong to-accent-soft text-sm font-semibold text-white shadow-sm transition hover:brightness-105"
                                onClick={() => setStep(2)}
                            >
                                Continue <Icon name="arrow-right" />
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        {field('username', 'Username', { autoComplete: 'username', autoFocus: true })}
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            {field('password', 'Password', { type: 'password', autoComplete: 'new-password' })}
                            {field('password_confirmation', 'Confirm the password', {
                                type: 'password',
                                autoComplete: 'new-password',
                            })}
                        </div>
                        <AuthCheck
                            id="terms"
                            name="terms"
                            checked={data.terms}
                            onChange={onHandleChange}
                            error={errors.terms}
                            required
                        >
                            I agree to the{' '}
                            <Link href={route('terms-of-service')} className={AUTH_LINK}>
                                terms of service
                            </Link>{' '}
                            and the{' '}
                            <Link href={route('privacy-policy')} className={AUTH_LINK}>
                                privacy policy
                            </Link>
                        </AuthCheck>
                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                className="h-12 rounded-full border border-tone-200 bg-surface px-6 text-sm font-semibold text-ink shadow-sm hover:bg-tone-50"
                                onClick={() => setStep(1)}
                            >
                                Back
                            </button>
                            <div className="grow">
                                <AuthSubmit loading={processing}>Create my account</AuthSubmit>
                            </div>
                        </div>
                    </>
                )}
            </form>
        </AuthLayout>
    );
}

Register.layout = AuthLayout.persistent;
