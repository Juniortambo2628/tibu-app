import { AuthSubmit } from '@okjt/dashboard';
import AuthLayout, { AuthStatus } from '@/Layouts/AuthLayout';
import { Head, Link, useForm } from '@inertiajs/react';

export default function VerifyEmail({ status }) {
    const { post, processing } = useForm({});

    const submit = (e) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <AuthLayout
            title="Verify your email"
            subtitle="Before you start, open the link we emailed you so we know this address is yours. No email? We can send another."
            footer={
                <Link href={route('logout')} method="post" as="button" className="text-sm text-muted hover:text-body">
                    Sign out
                </Link>
            }
        >
            <Head title="Verify your email" />

            {status === 'verification-link-sent' && (
                <AuthStatus>A new link is on its way to the address you signed up with.</AuthStatus>
            )}

            <form onSubmit={submit}>
                <AuthSubmit loading={processing}>{processing ? 'Sending…' : 'Send the link again'}</AuthSubmit>
            </form>
        </AuthLayout>
    );
}

VerifyEmail.layout = AuthLayout.persistent;
