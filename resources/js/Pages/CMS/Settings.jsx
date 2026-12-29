import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';

import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import { toast } from 'react-hot-toast';

// FilePond imports
import { FilePond, registerPlugin } from 'react-filepond';
import 'filepond/dist/filepond.min.css';
import FilePondPluginImagePreview from 'filepond-plugin-image-preview';
import 'filepond-plugin-image-preview/dist/filepond-plugin-image-preview.css';
import FilePondPluginFileValidateType from 'filepond-plugin-file-validate-type';

registerPlugin(FilePondPluginImagePreview, FilePondPluginFileValidateType);

import SectionOrder from './Partials/SectionOrder';
import ServiceTabsManager from './Partials/ServiceTabsManager';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';
import { formatLabel } from '@/Utils/formatUtils';
import TextArea from '@/Ui/TextArea';
import Icon from '@/Ui/Icon';

const GROUP_ICONS = {
    branding: 'hospital',
    billing: 'money-bill-wave',
    hero: 'star',
    hero_cards: 'th-large',
    about: 'info-circle',
    contact: 'phone',
};

/** "hero_cards" → "Hero cards" */
const groupTitle = (group) => {
    const words = group.replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
};

export default function Settings({ settings, serviceTabs }) {
    const { data, setData, post, errors } = useForm({
        settings: Object.values(settings)
            .flat()
            .reduce((acc, s) => {
                acc[s.key] = s.value;
                return acc;
            }, {}),
    });

    const handleChange = (key, value) => {
        setData('settings', {
            ...data.settings,
            [key]: value,
        });
    };

    const handleFileChange = (key, fileItems) => {
        if (fileItems.length > 0) {
            handleChange(key, fileItems[0].file);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('cms.update'), {
            onSuccess: () => toast.success('Landing page saved.'),
            onError: () => toast.error('The landing page could not be saved. Check the highlighted fields.'),
        });
    };

    return (
        <AuthenticatedLayout
            headerTitle="Landing page"
            breadcrumbs={[
                { label: 'Settings', url: route('admin.settings.index') },
                { label: 'CMS', active: true },
            ]}
        >
            <Head title="Landing page CMS" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Save CMS configuration',
                        icon: 'save',
                        onClick: handleSubmit,
                    },
                ]}
            />

            <div className="py-0">
                {/* Section Order Tool - Special Case */}
                {data.settings.landing_page_order && (
                    <div className="mb-12">
                        <SectionOrder
                            value={data.settings.landing_page_order}
                            onChange={(val) => handleChange('landing_page_order', val)}
                        />
                    </div>
                )}

                {/* Service Tabs Manager */}
                <ServiceTabsManager tabs={serviceTabs} />

                <form onSubmit={handleSubmit}>
                    {Object.entries(settings)
                        // landing_page_order has its own tool above; a group with nothing else is skipped.
                        .filter(([, items]) => items.some((item) => item.key !== 'landing_page_order'))
                        .map(([group, items]) => (
                            <section
                                key={`group-${group}`}
                                aria-labelledby={`cms-group-${group}`}
                                className="mb-8 rounded-2xl bg-surface p-6 sm:p-8 border border-tone-100"
                            >
                                <div className="mb-6 flex items-center gap-4 border-b border-tone-100 pb-4">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10 text-accent">
                                        <Icon name={GROUP_ICONS[group] || 'cog'} />
                                    </span>
                                    <h2 id={`cms-group-${group}`} className="mb-0 text-base font-semibold text-ink">
                                        {groupTitle(group)}
                                    </h2>
                                </div>
                                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                                    {items.map((item, itemIdx) => {
                                        // landing_page_order has its own tool above.
                                        if (item.key === 'landing_page_order') return null;
                                        const label = item.label || formatLabel(item.key);
                                        const value = data.settings[item.key];

                                        return (
                                            <FormField
                                                key={`setting-${item.id || item.key || itemIdx}`}
                                                label={label}
                                                htmlFor={item.type === 'image' ? undefined : item.key}
                                                className=""
                                                error={errors[`settings.${item.key}`]}
                                            >
                                                {item.type === 'textarea' ? (
                                                    <TextArea
                                                        id={item.key}
                                                        rows={4}
                                                        value={value || ''}
                                                        onChange={(e) => handleChange(item.key, e.target.value)}
                                                    />
                                                ) : item.type === 'image' ? (
                                                    <div className="space-y-3">
                                                        <FilePond
                                                            onupdatefiles={(fileItems) =>
                                                                handleFileChange(item.key, fileItems)
                                                            }
                                                            allowMultiple={false}
                                                            maxFiles={1}
                                                            labelIdle='Drag and drop an image or <span class="filepond--label-action">Browse</span>'
                                                            acceptedFileTypes={[
                                                                'image/png',
                                                                'image/jpeg',
                                                                'image/webp',
                                                                'image/gif',
                                                            ]}
                                                        />
                                                        {value && typeof value === 'string' && (
                                                            <div className="flex items-center gap-3 rounded-2xl border border-tone-100 bg-tint p-4">
                                                                <img
                                                                    src={resolvePublicImageUrl(
                                                                        value,
                                                                        '/assets/img/placeholders/no-image.png',
                                                                    )}
                                                                    className="h-20 w-20 shrink-0 rounded-xl border-2 border-white object-cover shadow-sm"
                                                                    alt={`Current ${label.toLowerCase()}`}
                                                                />
                                                                <div className="min-w-0">
                                                                    <span className="block text-xs font-semibold text-muted">
                                                                        Current image
                                                                    </span>
                                                                    <code className="block truncate text-xs text-accent">
                                                                        {value}
                                                                    </code>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <TextInput
                                                        id={item.key}
                                                        value={value || ''}
                                                        onChange={(e) => handleChange(item.key, e.target.value)}
                                                    />
                                                )}
                                            </FormField>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                </form>
            </div>
        </AuthenticatedLayout>
    );
}

Settings.layout = AuthenticatedLayout.persistent;
