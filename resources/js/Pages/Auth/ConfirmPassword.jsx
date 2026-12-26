import { AuthField, AuthSubmit } from '@okjt/dashboard';
import AuthLayout from '@/Layouts/AuthLayout';
import { Head, useForm } from '@inertiajs/react';

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, reset } = useForm({ password: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.confirm'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout title="Confirm your password" subtitle="This is a secure area. Type your password to go on.">
            <Head title="Confirm your password" />

            <form onSubmit={submit} className="space-y-5">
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
                    autoFocus
                />
                <div className="pt-2">
                    <AuthSubmit loading={processing}>Confirm</AuthSubmit>
                </div>
            </form>
        </AuthLayout>
    );
}

ConfirmPassword.layout = AuthLayout.persistent;
