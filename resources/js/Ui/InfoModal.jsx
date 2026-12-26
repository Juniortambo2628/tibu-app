import { useEffect, useState } from 'react';
import { DialogTitle } from '@headlessui/react';
import Modal, { ModalClose } from '@/Ui/Modal';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/**
 * A large tabbed detail dialog, laid out as the kit's TwoPaneDialog: the
 * title, then the sections on the left and the open one on the right. Built
 * on Modal, so it gets the shared backdrop, focus trap and Escape-to-close.
 * (TwoPaneDialog itself numbers its sections as steps; these are tabs.)
 *
 *   <InfoModal show title="Jane Doe" subtitle="Patient" onClose={…}
 *       tabs={[{ id: 'overview', label: 'Overview', icon: 'user', content: … }]} />
 */
export default function InfoModal({ show, onClose, title, subtitle, tabs = [], initialTab }) {
    const [activeTab, setActiveTab] = useState(initialTab || tabs[0]?.id);

    useEffect(() => {
        if (show && tabs.length > 0 && !tabs.find((t) => t.id === activeTab)) {
            setActiveTab(initialTab || tabs[0].id);
        }
    }, [show, tabs, initialTab]);

    return (
        <Modal show={!!show} onClose={onClose} maxWidth="6xl">
            <div className="flex h-[min(44rem,88vh)] flex-col">
                <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                    <div className="min-w-0">
                        <DialogTitle as="h2" className="truncate text-lg font-semibold text-ink">
                            {title}
                        </DialogTitle>
                        {subtitle && <p className="mt-0.5 text-sm text-tone-500">{subtitle}</p>}
                    </div>
                    <ModalClose onClose={onClose} />
                </header>

                <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                    <nav
                        className="shrink-0 border-b border-line bg-paper sm:w-56 sm:border-b-0 sm:border-r"
                        aria-label={`${title} sections`}
                    >
                        <div
                            role="tablist"
                            aria-orientation="vertical"
                            className="flex gap-1 overflow-x-auto p-2 sm:flex-col sm:p-3"
                        >
                            {tabs.map((tab) => {
                                const on = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        id={`info-tab-${tab.id}`}
                                        aria-selected={on}
                                        aria-controls="info-tab-panel"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cx(
                                            'flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors',
                                            on ? 'bg-ink text-white' : 'text-body hover:bg-tint',
                                        )}
                                    >
                                        <Icon name={tab.icon} className="w-4 text-center" />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </nav>

                    <section
                        id="info-tab-panel"
                        role="tabpanel"
                        aria-labelledby={`info-tab-${activeTab}`}
                        className="min-h-0 flex-1 overflow-y-auto p-5"
                    >
                        {tabs.find((t) => t.id === activeTab)?.content}
                    </section>
                </div>
            </div>
        </Modal>
    );
}
