import { AuthField, AuthSubmit } from '@okjt/dashboard';
import AuthLayout, { AUTH_LINK, AuthStatus } from '@/Layouts/AuthLayout';
import { Head, Link, useForm } from '@inertiajs/react';

export default function ForgotPassword({ status }) {
    const { data, setData, post, processing, errors } = useForm({ email: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <AuthLayout
            title="Forgot your password?"
            subtitle="Tell us your email address and we will send you a link to choose a new one."
            image="/assets/img/auth/patient-auth-image.jpg"
            tagline="Password recovery"
            text="Get back into your account securely."
            footer={
                <p>
                    Remembered it?{' '}
                    <Link href={route('login')} className={AUTH_LINK}>
                        Back to sign in
                    </Link>
                </p>
            }
        >
            <Head title="Forgot your password" />

            <AuthStatus>{status}</AuthStatus>

            <form onSubmit={submit} className="space-y-5">
                <AuthField
                    id="email"
                    name="email"
                    type="email"
                    label="Email"
                    value={data.email}
                    onChange={(e) => setData('email', e.target.value)}
                    placeholder="name@example.com"
                    error={errors.email}
                    autoComplete="email"
                    required
                    autoFocus
                />
                <div className="pt-2">
                    <AuthSubmit loading={processing}>{processing ? 'Sending…' : 'Email me a reset link'}</AuthSubmit>
                </div>
            </form>
        </AuthLayout>
    );
}

ForgotPassword.layout = AuthLayout.persistent;
