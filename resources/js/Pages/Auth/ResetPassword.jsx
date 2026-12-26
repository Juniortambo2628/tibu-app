import { AuthField, AuthSubmit } from '@okjt/dashboard';
import AuthLayout, { AUTH_LINK } from '@/Layouts/AuthLayout';
import { Head, Link, useForm } from '@inertiajs/react';

export default function ResetPassword({ token, email }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token: token,
        email: email,
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.store'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout
            title="Choose a new password"
            subtitle="Make it at least 8 characters. You will sign in with it from now on."
            image="/assets/img/auth/patient-auth-image.jpg"
            tagline="Password recovery"
            text="Get back into your account securely."
            footer={
                <Link href={route('login')} className={AUTH_LINK}>
                    Back to sign in
                </Link>
            }
        >
            <Head title="Choose a new password" />

            <form onSubmit={submit} className="space-y-5">
                <AuthField
                    id="email"
                    name="email"
                    type="email"
                    label="Email"
                    value={data.email}
                    onChange={(e) => setData('email', e.target.value)}
                    error={errors.email}
                    autoComplete="username"
                    required
                />
                <AuthField
                    id="password"
                    name="password"
                    type="password"
                    label="New password"
                    value={data.password}
                    onChange={(e) => setData('password', e.target.value)}
                    error={errors.password}
                    autoComplete="new-password"
                    required
                    autoFocus
                />
                <AuthField
                    id="password_confirmation"
                    name="password_confirmation"
                    type="password"
                    label="Confirm the new password"
                    value={data.password_confirmation}
                    onChange={(e) => setData('password_confirmation', e.target.value)}
                    error={errors.password_confirmation}
                    autoComplete="new-password"
                    required
                />
                <div className="pt-2">
                    <AuthSubmit loading={processing}>{processing ? 'Saving…' : 'Save the new password'}</AuthSubmit>
                </div>
            </form>
        </AuthLayout>
    );
}

ResetPassword.layout = AuthLayout.persistent;
