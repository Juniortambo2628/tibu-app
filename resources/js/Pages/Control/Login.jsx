import { AuthField, AuthSubmit } from '@okjt/dashboard';
import { Head, useForm } from '@inertiajs/react';
import AuthLayout, { AuthCheck } from '@/Layouts/AuthLayout';

export default function Login() {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '', remember: false });

    const submit = (e) => {
        e.preventDefault();
        post(route('control.login.attempt'), { onFinish: () => reset('password') });
    };

    return (
        <AuthLayout
            title="Superadmin sign-in"
            subtitle="For the team running Tibu."
            image="/assets/img/site/team-1200.webp"
            tagline="Tibu control plane"
            text="Facilities, onboarding and billing for the whole network."
        >
            <Head title="Control plane sign-in" />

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
                    autoFocus
                    required
                />
                <AuthField
                    id="password"
                    name="password"
                    type="password"
                    label="Password"
                    value={data.password}
                    onChange={(e) => setData('password', e.target.value)}
                    error={errors.password}
                    autoComplete="current-password"
                    required
                />
                <AuthCheck
                    id="remember"
                    name="remember"
                    checked={data.remember}
                    onChange={(e) => setData('remember', e.target.checked)}
                >
                    Remember me
                </AuthCheck>
                <div className="pt-2">
                    <AuthSubmit loading={processing}>{processing ? 'Signing in…' : 'Sign in'}</AuthSubmit>
                </div>
            </form>
        </AuthLayout>
    );
}

Login.layout = AuthLayout.persistent;
