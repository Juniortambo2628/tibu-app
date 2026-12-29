import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import { toast } from 'react-hot-toast';
import { BUTTON, BUTTON_DANGER_SM, BUTTON_SM } from '@/Ui/Buttons';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';
import { SERVICE_ICON_NAMES, serviceIcon } from '@/Site/serviceIcons';

export default function ServiceTabsManager({ tabs: initialTabs }) {
    const [tabs, setTabs] = useState(initialTabs || []); // Manage local state for tabs
    const [activeIndex, setActiveIndex] = useState(null);
    const { setData, post, processing } = useForm({ tabs });

    const toggleAccordion = (index) => {
        setActiveIndex(activeIndex === index ? null : index);
    };

    const addTab = () => {
        const newTab = { title: 'New service', icon: 'star', content_title: '', content_lead: '', content_body: '' };
        const newTabs = [...tabs, newTab];
        setTabs(newTabs);
        setData('tabs', newTabs);
        setActiveIndex(tabs.length); // Open the new tab
    };

    const removeTab = (index) => {
        const newTabs = tabs.filter((_, i) => i !== index);
        setTabs(newTabs);
        setData('tabs', newTabs);
        if (activeIndex === index) setActiveIndex(null);
    };

    const updateTab = (index, field, value) => {
        const newTabs = tabs.map((tab, i) => (i === index ? { ...tab, [field]: value } : tab));
        setTabs(newTabs);
        setData('tabs', newTabs);
    };

    const saveTabs = () => {
        post(route('cms.service-tabs.update'), {
            preserveScroll: true,
            onSuccess: () => toast.success('Service tabs saved.'),
            onError: () => toast.error('The service tabs could not be saved.'),
        });
    };

    return (
        <section
            aria-labelledby="service-tabs"
            className="mb-8 rounded-2xl bg-surface p-6 sm:p-8 border border-tone-100"
        >
            <div className="mb-6 flex items-center justify-between border-b border-tone-100 pb-4">
                <div className="flex items-center gap-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10 text-accent">
                        <Icon name="layer-group" />
                    </span>
                    <h2 id="service-tabs" className="mb-0 text-base font-semibold text-ink">
                        Service tabs
                    </h2>
                </div>
                <button onClick={addTab} type="button" className={BUTTON_SM}>
                    <Icon name="plus" className="mr-1" /> Add tab
                </button>
            </div>

            <div className="space-y-4">
                {tabs.map((tab, index) => {
                    const open = activeIndex === index;
                    const id = `service-tab-${index}`;
                    return (
                        <div className="overflow-hidden rounded-2xl border border-tone-200" key={index}>
                            <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={id}
                                className={`flex w-full items-center justify-between p-6 text-left transition-colors ${open ? 'bg-accent/5' : 'bg-tint hover:bg-tone-100'}`}
                                onClick={() => toggleAccordion(index)}
                            >
                                <span className="flex items-center gap-3">
                                    <ServiceIcon name={tab.icon} />
                                    <span className={`font-semibold ${open ? 'text-accent' : 'text-body'}`}>
                                        {tab.title || `Tab ${index + 1}`}
                                    </span>
                                </span>
                                <Icon
                                    name="chevron-down"
                                    className={`transition-transform ${open ? 'rotate-180 text-accent' : 'text-muted'}`}
                                />
                            </button>

                            {open && (
                                <div id={id} className="border-t border-tone-100 bg-surface p-6 sm:p-8">
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        <FormField label="Tab title" htmlFor={`${id}-title`} className="">
                                            <TextInput
                                                id={`${id}-title`}
                                                value={tab.title}
                                                onChange={(e) => updateTab(index, 'title', e.target.value)}
                                            />
                                        </FormField>
                                        <FormField
                                            label="Icon"
                                            htmlFor={`${id}-icon`}
                                            className=""
                                            hint="As it shows on the website."
                                        >
                                            <FormSelect
                                                id={`${id}-icon`}
                                                value={String(tab.icon || '').replace(/^(fa[srb]? )?fa-/, '')}
                                                onChange={(e) => updateTab(index, 'icon', e.target.value)}
                                                placeholder="Choose an icon"
                                                options={ICON_OPTIONS}
                                            />
                                        </FormField>
                                        <FormField label="Content title" htmlFor={`${id}-ctitle`} className="">
                                            <TextInput
                                                id={`${id}-ctitle`}
                                                value={tab.content_title}
                                                onChange={(e) => updateTab(index, 'content_title', e.target.value)}
                                            />
                                        </FormField>
                                        <FormField
                                            label="Lead"
                                            htmlFor={`${id}-lead`}
                                            className=""
                                            hint="The bold line under the title."
                                        >
                                            <TextInput
                                                id={`${id}-lead`}
                                                value={tab.content_lead}
                                                onChange={(e) => updateTab(index, 'content_lead', e.target.value)}
                                            />
                                        </FormField>
                                        <FormField label="Body text" htmlFor={`${id}-body`} className="md:col-span-2">
                                            <TextArea
                                                id={`${id}-body`}
                                                rows={4}
                                                value={tab.content_body}
                                                onChange={(e) => updateTab(index, 'content_body', e.target.value)}
                                            />
                                        </FormField>
                                        <div className="flex justify-end md:col-span-2">
                                            <button
                                                onClick={() => removeTab(index)}
                                                type="button"
                                                className={BUTTON_DANGER_SM}
                                            >
                                                <Icon name="trash" className="mr-1" /> Remove tab
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {tabs.length > 0 && (
                <div className="mt-6 flex justify-end">
                    <button onClick={saveTabs} disabled={processing} type="button" className={BUTTON}>
                        {processing ? 'Saving…' : 'Save all tabs'}
                    </button>
                </div>
            )}
        </section>
    );
}

const ICON_OPTIONS = SERVICE_ICON_NAMES.map((name) => ({ value: name, label: name.replace(/-/g, ' ') }));

/** The service's icon as the website draws it. */
function ServiceIcon({ name }) {
    const Glyph = serviceIcon(name);
    return <Glyph className="h-4 w-4 text-accent" aria-hidden="true" />;
}
