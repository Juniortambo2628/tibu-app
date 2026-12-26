import { AuthError, AuthField, AuthSubmit, GoogleButton } from '@okjt/dashboard';
import AuthLayout, { AUTH_LINK, AuthCheck, AuthStatus } from '@/Layouts/AuthLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { getPasskey, passkeyError, passkeysSupported } from '@/Utils/webauthn';
import Icon from '@/Ui/Icon';

const SECONDARY =
    'flex w-full items-center justify-center gap-2 rounded-full border border-tone-200 bg-surface px-4 py-3 text-sm font-semibold text-ink shadow-sm transition-colors hover:bg-tone-50 disabled:opacity-50';

export default function Login({ status, canResetPassword, authType = 'patient', cms }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const [passkeyBusy, setPasskeyBusy] = useState(false);
    const [passkeyMessage, setPasskeyMessage] = useState(null);

    const signInWithPasskey = async () => {
        setPasskeyBusy(true);
        setPasskeyMessage(null);
        try {
            const { data: options } = await window.axios.post(route('login.passkey.options'));
            const credential = await getPasskey(options);
            router.post(route('login.passkey'), { credential }, { onFinish: () => setPasskeyBusy(false) });
        } catch (err) {
            setPasskeyMessage(passkeyError(err));
            setPasskeyBusy(false);
        }
    };

    const isStaff = authType === 'staff';
    const portal = isStaff ? 'Staff portal' : 'Patient portal';

    const submit = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout
            title="Welcome back"
            subtitle={`Sign in to the ${portal.toLowerCase()}.`}
            image={isStaff ? '/assets/img/auth/staff-auth-image.jpg' : '/assets/img/auth/patient-auth-image.jpg'}
            tagline={portal}
            text={isStaff ? 'Secure access for healthcare professionals.' : 'Your health journey starts here.'}
            footer={
                isStaff ? (
                    <p>
                        No account yet?{' '}
                        <a href={`mailto:${cms?.contact_email || ''}`} className={AUTH_LINK}>
                            Ask your administrator
                        </a>
                    </p>
                ) : (
                    <p>
                        No account yet?{' '}
                        <Link href={route('register')} className={AUTH_LINK}>
                            Create one
                        </Link>
                    </p>
                )
            }
        >
            <Head title={`Sign in: ${portal}`} />

            <AuthStatus>{status}</AuthStatus>
            <AuthError>{passkeyMessage || errors.passkey}</AuthError>

            <form onSubmit={submit} className="space-y-5">
                <AuthField
                    id="email"
                    name="email"
                    label="Email or username"
                    value={data.email}
                    onChange={(e) => setData('email', e.target.value)}
                    placeholder="name@example.com or username"
                    error={errors.email}
                    required
                    autoFocus
                    autoComplete="username"
                />
                <AuthField
                    id="password"
                    name="password"
                    type="password"
                    label="Password"
                    value={data.password}
                    onChange={(e) => setData('password', e.target.value)}
                    placeholder="Type your password"
                    error={errors.password}
                    required
                    autoComplete="current-password"
                />
                <div className="-mt-1 flex items-center justify-between gap-3">
                    <AuthCheck
                        id="remember"
                        name="remember"
                        checked={data.remember}
                        onChange={(e) => setData('remember', e.target.checked)}
                    >
                        Remember me
                    </AuthCheck>
                    {canResetPassword && (
                        <Link href={route('password.request')} className="text-sm text-muted hover:text-body">
                            Forgot your password?
                        </Link>
                    )}
                </div>
                <div className="pt-2">
                    <AuthSubmit loading={processing}>{processing ? 'Signing in…' : 'Sign in'}</AuthSubmit>
                </div>
            </form>

            <div className="relative my-5" aria-hidden="true">
                <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-tone-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                    <span className="bg-paper px-3 text-faint">or</span>
                </div>
            </div>

            <div className="space-y-3">
                {passkeysSupported() && (
                    <button type="button" onClick={signInWithPasskey} disabled={passkeyBusy} className={SECONDARY}>
                        <Icon name="fingerprint" />
                        {passkeyBusy ? 'Waiting for your device…' : 'Sign in with a passkey'}
                    </button>
                )}
                <GoogleButton href={route('auth.google', { role: authType })} />
            </div>
        </AuthLayout>
    );
}

Login.layout = AuthLayout.persistent;
