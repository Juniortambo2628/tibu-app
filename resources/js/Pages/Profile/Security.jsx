import { Head, router, useForm, usePage } from '@inertiajs/react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { createPasskey, passkeyError, passkeysSupported } from '@/Utils/webauthn';
import { BUTTON, BUTTON_ACCENT, BUTTON_DANGER, BUTTON_SM } from '@/Ui/Buttons';
import Notice from '@/Ui/Notice';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const TONE_BUTTONS = { primary: BUTTON_ACCENT, light: BUTTON, danger: BUTTON_DANGER };

/** A small form that asks for the current password before a sensitive change. */
function PasswordAction({ routeName, url, method = 'post', label, tone = 'primary', id }) {
    const form = useForm({ password: '' });

    const submit = (e) => {
        e.preventDefault();
        form.submit(method, url ?? route(routeName), { preserveScroll: true, onFinish: () => form.reset('password') });
    };

    return (
        <form onSubmit={submit} className="tibu-row gap-2 items-end">
            <FormField
                label="Your password"
                htmlFor={id}
                error={form.errors.password}
                className="col-span-12 sm:col-span-7"
            >
                <TextInput
                    id={id}
                    type="password"
                    autoComplete="current-password"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    required
                />
            </FormField>
            <div className="col-span-12 sm:col-span-5">
                <button
                    type="submit"
                    className={cx(TONE_BUTTONS[tone] ?? BUTTON_ACCENT, 'w-full justify-center')}
                    disabled={form.processing}
                >
                    {label}
                </button>
            </div>
        </form>
    );
}

function QrCode({ uri }) {
    const [src, setSrc] = useState(null);
    useEffect(() => {
        QRCode.toDataURL(uri, { margin: 1, width: 200 })
            .then(setSrc)
            .catch(() => setSrc(null));
    }, [uri]);
    return src ? <img src={src} alt="QR code to scan with your authenticator app" width="200" height="200" /> : null;
}

function RecoveryCodes({ codes }) {
    return (
        <Notice tone="warning" title="Save these recovery codes now" className="mb-6">
            <p className="mb-4">
                Each one signs you in once if you lose your phone. Keep them somewhere safe, away from your phone. You
                won&apos;t see them again.
            </p>
            <ul className="mb-4 grid grid-cols-1 gap-1 font-mono sm:grid-cols-2">
                {codes.map((code) => (
                    <li key={code}>{code}</li>
                ))}
            </ul>
            <button
                type="button"
                className={BUTTON_SM}
                onClick={() => navigator.clipboard?.writeText(codes.join('\n'))}
            >
                <Icon name="copy" className="mr-2" />
                Copy codes
            </button>
        </Notice>
    );
}

/** Passkeys: add one on this device, or remove one (needs the password). */
function Passkeys({ passkeys }) {
    const { errors } = usePage().props;
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [removing, setRemoving] = useState(null);
    const supported = passkeysSupported();

    const add = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const { data: options } = await window.axios.post(route('security.passkeys.options'));
            const credential = await createPasskey(options);
            router.post(
                route('security.passkeys.store'),
                { name: name || 'Passkey', credential },
                { preserveScroll: true, onSuccess: () => setName(''), onFinish: () => setBusy(false) },
            );
        } catch (err) {
            setError(passkeyError(err));
            setBusy(false);
        }
    };

    return (
        <DashboardPanel title="Passkeys" icon="fingerprint" headerVariant="section" bodyClassName="p-4">
            <p className="mb-4 text-sm text-muted">
                Sign in with your fingerprint, face or phone screen lock instead of a password. It works on this device,
                or on a phone you hold near it.
            </p>

            {passkeys.length > 0 && (
                <ul className="divide-y divide-tone-100 mb-4">
                    {passkeys.map((p) => (
                        <li key={p.id} className="py-3 px-0">
                            <div className="flex items-center gap-2">
                                <Icon name="key" className="text-accent" />
                                <div className="grow">
                                    <div className="font-semibold">{p.name}</div>
                                    <div className="text-sm text-muted">
                                        Added {p.added}
                                        {p.last_used ? ` · last used ${p.last_used}` : ''}
                                    </div>
                                </div>
                                {removing !== p.id && (
                                    <button type="button" className={BUTTON_SM} onClick={() => setRemoving(p.id)}>
                                        Remove
                                    </button>
                                )}
                            </div>
                            {removing === p.id && (
                                <div className="mt-2">
                                    <PasswordAction
                                        id={`password_passkey_${p.id}`}
                                        url={route('security.passkeys.destroy', p.id)}
                                        method="delete"
                                        label="Remove passkey"
                                        tone="danger"
                                    />
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {supported ? (
                <form onSubmit={add} className="flex flex-col gap-2">
                    <FormField label="Name this device" htmlFor="passkey_name" className="">
                        <TextInput
                            id="passkey_name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Reception laptop, My phone"
                            maxLength={80}
                        />
                    </FormField>
                    <button type="submit" className={BUTTON_ACCENT} disabled={busy}>
                        <Icon name="plus" className="mr-2" />
                        {busy ? 'Waiting for your device…' : 'Add a passkey'}
                    </button>
                </form>
            ) : (
                <p className="mb-0 text-sm text-amber-800">
                    This browser can&apos;t make passkeys. Try an up-to-date Chrome, Edge, Safari or Firefox.
                </p>
            )}
            {(error || errors.passkey) && (
                <div className="text-sm text-red-700 mt-2" role="alert">
                    {error || errors.passkey}
                </div>
            )}
        </DashboardPanel>
    );
}

/** Sign-in security (Onboarding v2, phase 2c): two-step sign-in with an authenticator app. */
function Security({ enabled, enabledAt, codesLeft, recoveryCodes, setup, passkeys = [] }) {
    const confirm = useForm({ code: '' });

    const submitCode = (e) => {
        e.preventDefault();
        confirm.post(route('security.two-factor.confirm'), {
            preserveScroll: true,
            onFinish: () => confirm.reset('code'),
        });
    };

    return (
        <AuthenticatedLayout headerTitle="Sign-in security" breadcrumbs={[{ label: 'Security', active: true }]}>
            <Head title="Sign-in security" />

            <div className="tibu-row gap-6">
                <div className="col-span-12 xl:col-span-8">
                    {recoveryCodes && <RecoveryCodes codes={recoveryCodes} />}

                    <DashboardPanel
                        title="Two-step sign-in"
                        icon="shield-halved"
                        headerVariant="section"
                        bodyClassName="p-4"
                    >
                        {enabled && (
                            <>
                                <p className="mb-1">
                                    <Icon name="circle-check" className="text-emerald-700 mr-2" />
                                    <strong>On</strong> since {enabledAt}. After your password, Tibu asks for a code
                                    from your authenticator app.
                                </p>
                                <p className="text-sm text-muted mb-6">
                                    {codesLeft} recovery {codesLeft === 1 ? 'code' : 'codes'} left.
                                </p>

                                <h3 className="mt-6 mb-1 text-sm font-semibold">New recovery codes</h3>
                                <p className="mb-2 text-sm text-muted">Replaces your current codes.</p>
                                <PasswordAction
                                    id="password_codes"
                                    routeName="security.recovery-codes"
                                    label="Make new codes"
                                    tone="light"
                                />

                                <h3 className="mt-6 mb-1 text-sm font-semibold">Turn off</h3>
                                <PasswordAction
                                    id="password_disable"
                                    routeName="security.two-factor.disable"
                                    method="delete"
                                    label="Turn off two-step sign-in"
                                    tone="danger"
                                />
                            </>
                        )}

                        {!enabled && !setup && (
                            <>
                                <p className="mb-4">
                                    Protect your account with a code from an authenticator app (Google Authenticator,
                                    Microsoft Authenticator, Authy and others) as well as your password.
                                </p>
                                <PasswordAction
                                    id="password_start"
                                    routeName="security.two-factor.start"
                                    label="Set up two-step sign-in"
                                />
                            </>
                        )}

                        {!enabled && setup && (
                            <div className="tibu-row gap-6 items-center">
                                <div className="col-span-12 md:col-span-5 text-center">
                                    <QrCode uri={setup.uri} />
                                </div>
                                <div className="col-span-12 md:col-span-7">
                                    <ol className="mb-4 list-decimal pl-5">
                                        <li className="mb-2">Open your authenticator app and add an account.</li>
                                        <li className="mb-2">
                                            Scan the QR code, or type this key:
                                            <div className="font-mono font-semibold mt-1 select-all">
                                                {setup.secret}
                                            </div>
                                        </li>
                                        <li>Enter the 6-digit code the app shows.</li>
                                    </ol>
                                    <form onSubmit={submitCode} className="tibu-row gap-2 items-end">
                                        <FormField
                                            label="Code"
                                            htmlFor="code"
                                            error={confirm.errors.code}
                                            className="col-span-12 sm:col-span-6"
                                        >
                                            <TextInput
                                                id="code"
                                                inputMode="numeric"
                                                autoComplete="one-time-code"
                                                value={confirm.data.code}
                                                onChange={(e) => confirm.setData('code', e.target.value)}
                                                required
                                            />
                                        </FormField>
                                        <div className="col-span-12 sm:col-span-6 flex gap-2">
                                            <button
                                                type="submit"
                                                className={BUTTON_ACCENT}
                                                disabled={confirm.processing}
                                            >
                                                Turn on
                                            </button>
                                            <button
                                                type="button"
                                                className={BUTTON}
                                                onClick={() => router.delete(route('security.two-factor.cancel'))}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        )}
                    </DashboardPanel>
                </div>

                <div className="col-span-12 xl:col-span-4">
                    <Passkeys passkeys={passkeys} />
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Security.layout = AuthenticatedLayout.persistent;

export default Security;
