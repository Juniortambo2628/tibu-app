import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import Checkbox from '@/Ui/Checkbox';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { contrastWithWhite } from '@/Utils/colourUtils';
import { BUTTON, BUTTON_ACCENT, BUTTON_SM } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

/** A local preview URL for a chosen file, revoked when it changes. */
function useObjectUrl(file) {
    const [url, setUrl] = useState(null);
    useEffect(() => {
        if (!file) return setUrl(null);
        const next = URL.createObjectURL(file);
        setUrl(next);
        return () => URL.revokeObjectURL(next);
    }, [file]);
    return url;
}

function ContrastNote({ ratio, contrast }) {
    if (ratio === null) return null;
    if (ratio < contrast.min) {
        return (
            <div className="text-sm text-red-700 mt-2" role="status">
                Contrast {ratio}:1. White text is hard to read on this colour; choose a darker one.
            </div>
        );
    }
    return (
        <div className={`text-sm mt-2 ${ratio < contrast.good ? 'text-amber-800' : 'text-emerald-700'}`} role="status">
            Contrast {ratio}:1 with white text
            {ratio < contrast.good ? ': fine for buttons and headings, a darker shade reads better.' : ': good.'}
        </div>
    );
}

/** Branding (Onboarding v2, phase 2b): name, logo, colour, favicon and contact details, with a live preview. */
function Branding({ values, logoUrl, hasLogo, faviconUrl, contrast }) {
    const { brand } = usePage().props;
    const form = useForm({ ...values, logo: null, favicon: null, remove_logo: false, remove_favicon: false });
    const { data, setData, errors, processing } = form;

    const logoPreview = useObjectUrl(data.logo);
    const faviconPreview = useObjectUrl(data.favicon);
    const colour = data.brand_color || brand.color;
    const ratio = useMemo(() => contrastWithWhite(colour), [colour]);
    const shownLogo = logoPreview ?? (data.remove_logo || !hasLogo ? brand.mark : logoUrl);

    const submit = (e) => {
        e.preventDefault();
        form.post(route('setup.branding.update'), { forceFormData: true, preserveScroll: true });
    };

    const field = (key, label, props = {}) => (
        <FormField
            label={label}
            htmlFor={key}
            error={errors[key]}
            className={props.wide ? 'col-span-12' : 'col-span-12 md:col-span-6'}
        >
            <TextInput
                id={key}
                value={data[key] ?? ''}
                onChange={(e) => setData(key, e.target.value)}
                className="w-full"
                {...props.input}
            />
        </FormField>
    );

    return (
        <AuthenticatedLayout
            headerTitle="Branding"
            breadcrumbs={[
                { label: 'Setup', url: route('setup.index') },
                { label: 'Branding', active: true },
            ]}
        >
            <Head title="Branding" />

            <form onSubmit={submit} className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-7 flex flex-col gap-4">
                    <DashboardPanel title="Name and logo" icon="image" headerVariant="section" bodyClassName="p-4">
                        <div className="tibu-row gap-4">
                            {field('clinic_name', 'Facility name', {
                                wide: true,
                                input: { required: true, maxLength: 120 },
                            })}
                            <FormField
                                label="Logo"
                                htmlFor="logo"
                                error={errors.logo}
                                className="col-span-12 md:col-span-6"
                            >
                                <TextInput
                                    id="logo"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => setData('logo', e.target.files[0] ?? null)}
                                />
                                <div className="mt-1.5 text-sm text-muted">
                                    PNG, JPG or WebP, up to 1 MB. Square works best.
                                </div>
                                {hasLogo && !data.logo && (
                                    <Checkbox
                                        id="remove_logo"
                                        className="mt-2"
                                        label="Remove the current logo"
                                        checked={data.remove_logo}
                                        onChange={(e) => setData('remove_logo', e.target.checked)}
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="Browser tab icon"
                                htmlFor="favicon"
                                error={errors.favicon}
                                className="col-span-12 md:col-span-6"
                            >
                                <TextInput
                                    id="favicon"
                                    type="file"
                                    accept="image/png,image/x-icon,.ico"
                                    onChange={(e) => setData('favicon', e.target.files[0] ?? null)}
                                />
                                <div className="mt-1.5 text-sm text-muted">
                                    PNG or ICO, up to 256 KB. Leave empty to use the Tibu icon.
                                </div>
                                {faviconUrl && !data.favicon && (
                                    <Checkbox
                                        id="remove_favicon"
                                        className="mt-2"
                                        label="Remove the current icon"
                                        checked={data.remove_favicon}
                                        onChange={(e) => setData('remove_favicon', e.target.checked)}
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="Brand colour"
                                htmlFor="brand_color"
                                error={errors.brand_color}
                                className="col-span-12"
                            >
                                <div className="flex items-center gap-2">
                                    <input
                                        id="brand_color"
                                        type="color"
                                        className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-tone-200 bg-surface p-1"
                                        value={colour}
                                        onChange={(e) => setData('brand_color', e.target.value)}
                                        aria-describedby="brand_color_note"
                                    />
                                    <TextInput
                                        aria-label="Brand colour code"
                                        value={data.brand_color}
                                        onChange={(e) => setData('brand_color', e.target.value.trim())}
                                        placeholder="Tibu pink"
                                        maxLength={7}
                                        className="w-auto"
                                    />
                                    {data.brand_color && (
                                        <button
                                            type="button"
                                            className={BUTTON_SM}
                                            onClick={() => setData('brand_color', '')}
                                        >
                                            Use Tibu pink
                                        </button>
                                    )}
                                </div>
                                <div id="brand_color_note">
                                    <ContrastNote ratio={ratio} contrast={contrast} />
                                </div>
                            </FormField>
                        </div>
                    </DashboardPanel>

                    <DashboardPanel
                        title="Contact details"
                        icon="address-card"
                        headerVariant="section"
                        bodyClassName="p-4"
                    >
                        <div className="tibu-row gap-4">
                            {field('contact_phone', 'Phone', { input: { type: 'tel', maxLength: 32 } })}
                            {field('contact_email', 'Email', { input: { type: 'email', maxLength: 255 } })}
                            {field('contact_address', 'Address', { wide: true, input: { maxLength: 255 } })}
                            {field('contact_hours', 'Opening hours', {
                                wide: true,
                                input: { maxLength: 255, placeholder: 'e.g. Mon–Sat 8am–6pm, emergencies 24 hours' },
                            })}
                        </div>
                    </DashboardPanel>

                    <div className="flex gap-2">
                        <button type="submit" className={BUTTON_ACCENT} disabled={processing}>
                            {processing && <Icon name="spinner" className="animate-spin mr-2" />}
                            Save branding
                        </button>
                        <Link href={route('setup.index')} className={BUTTON}>
                            Back to setup
                        </Link>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-5">
                    <DashboardPanel title="Preview" icon="eye" headerVariant="section" bodyClassName="p-4">
                        <div className="border border-tone-100 rounded-2xl overflow-hidden">
                            <div className="flex items-center gap-2 px-4 py-2 bg-tint border-b border-tone-100">
                                {faviconPreview || faviconUrl ? (
                                    <img src={faviconPreview ?? faviconUrl} alt="" width="16" height="16" />
                                ) : (
                                    <img src={shownLogo} alt="" width="16" height="16" />
                                )}
                                <span className="text-sm truncate">{data.clinic_name || 'Your facility'}</span>
                            </div>
                            <div className="p-6 text-center">
                                <img
                                    src={shownLogo}
                                    alt="Logo preview"
                                    width="72"
                                    height="72"
                                    className="rounded-xl mb-4 object-contain"
                                />
                                <div className="font-semibold text-lg mb-1">{data.clinic_name || 'Your facility'}</div>
                                {data.contact_hours && (
                                    <div className="text-sm text-muted mb-4">{data.contact_hours}</div>
                                )}
                                <span
                                    className="inline-block rounded-full px-6 py-2 font-semibold text-white"
                                    style={{ background: colour }}
                                >
                                    Book an appointment
                                </span>
                            </div>
                        </div>
                        <p className="text-sm text-muted mt-4 mb-0">
                            Saved changes apply to your dashboard and public pages. Public pages go live once your
                            facility is verified.{' '}
                            <a href={route('welcome')} target="_blank" rel="noopener">
                                Preview your public pages
                            </a>
                        </p>
                    </DashboardPanel>
                </div>
            </form>
        </AuthenticatedLayout>
    );
}

Branding.layout = AuthenticatedLayout.persistent;

export default Branding;
