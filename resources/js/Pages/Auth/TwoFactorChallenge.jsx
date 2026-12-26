import { AuthError, TwoFactorForm } from '@okjt/dashboard';
import AuthLayout, { AUTH_LINK } from '@/Layouts/AuthLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';

/** The second sign-in step: a code from the authenticator app, or a recovery code. */
export default function TwoFactorChallenge() {
    const [recovery, setRecovery] = useState(false);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({ code: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('two-factor.verify'), { onFinish: () => reset('code') });
    };

    return (
        <AuthLayout
            title="Two-step verification"
            subtitle={
                recovery
                    ? 'Enter one of the recovery codes you saved when you turned on two-step sign-in. Each works once.'
                    : 'Open your authenticator app and enter the 6-digit code for Tibu.'
            }
            image="/assets/img/auth/staff-auth-image.jpg"
            tagline="Two-step sign-in"
            text="One more step to keep your facility's records safe."
            footer={
                <Link href={route('login')} className={AUTH_LINK}>
                    Back to sign in
                </Link>
            }
        >
            <Head title="Two-step sign-in" />

            <AuthError>{errors.code}</AuthError>
            <TwoFactorForm
                id="code"
                code={data.code}
                onCode={(code) => setData('code', code)}
                loading={processing}
                onSubmit={submit}
                recovery={recovery}
            />
            <div className="mt-4 text-center">
                <button
                    type="button"
                    className="text-sm text-muted hover:text-body"
                    onClick={() => {
                        setRecovery(!recovery);
                        reset('code');
                        clearErrors();
                    }}
                >
                    {recovery ? 'Use a code from your app instead' : 'Lost your phone? Use a recovery code'}
                </button>
            </div>
        </AuthLayout>
    );
}

TwoFactorChallenge.layout = AuthLayout.persistent;
