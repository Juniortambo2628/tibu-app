import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { ContextMenu } from '@okjt/ui';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import Icon, { iconComponent } from '@/Ui/Icon';
import { BUTTON, BUTTON_ACCENT, BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';

const reportLinks = [
    { key: 'overview', label: 'Overview', route: 'reports.index', icon: 'chart-pie' },
    { key: 'financial', label: 'Financial', route: 'reports.financial', icon: 'file-invoice-dollar' },
    { key: 'appointments', label: 'Appointments', route: 'reports.appointments', icon: 'calendar-check' },
    { key: 'patients', label: 'Patients', route: 'reports.patients', icon: 'users' },
    { key: 'laboratory', label: 'Laboratory', route: 'reports.laboratory', icon: 'flask' },
    { key: 'pharmacy', label: 'Pharmacy', route: 'reports.pharmacy', icon: 'prescription-bottle-alt' },
    { key: 'void-audit', label: 'Void audit', route: 'admin.void-audit.index', icon: 'ban' },
];

export const REPORT_EXPORT_TYPES = [
    { type: 'financial', label: 'Financial report', icon: 'file-invoice-dollar' },
    { type: 'patients', label: 'Patients report', icon: 'users' },
    { type: 'appointments', label: 'Appointments report', icon: 'calendar' },
    { type: 'consultations', label: 'Consultations report', icon: 'stethoscope' },
    { type: 'laboratory', label: 'Laboratory report', icon: 'flask' },
    { type: 'pharmacy', label: 'Pharmacy report', icon: 'prescription-bottle-alt' },
];

/** The links between the reports; `active` is the current one's key. */
export default function ReportsNav({ active }) {
    return (
        <nav aria-label="Reports" className="mb-6 flex flex-wrap gap-2">
            {reportLinks.map((item) => (
                <Link
                    key={item.key}
                    href={route(item.route)}
                    aria-current={active === item.key ? 'page' : undefined}
                    className={active === item.key ? BUTTON_ACCENT_SM : BUTTON_SM}
                >
                    <Icon name={item.icon} className="mr-2 opacity-75" />
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}

/**
 * The period a report covers, with Apply and CSV export: one `exportType`,
 * or several `exportTypes` behind a menu.
 */
export function ReportDateFilter({
    from,
    to,
    onFromChange,
    onToChange,
    onApply,
    exportType,
    exportTypes,
    exporting,
    onExport,
}) {
    const [menu, setMenu] = useState(null);

    const exportCsv = (type) => {
        const target = type || exportType;
        if (!target) return;

        if (onExport) {
            onExport(target);
            return;
        }

        window.open(route('reports.export') + `?type=${target}&from=${from}&to=${to}`, '_blank');
    };

    const multiExport = exportTypes && exportTypes.length > 0;

    const openMenu = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setMenu({ x: Math.max(8, rect.right - 208), y: rect.bottom + 4 });
    };

    return (
        <div className="mb-6 flex flex-wrap items-end gap-4 rounded-2xl bg-surface p-4 border border-tone-100">
            <FormField label="From" htmlFor="report_from" className="w-40">
                <TextInput id="report_from" type="date" value={from} onChange={(e) => onFromChange(e.target.value)} />
            </FormField>
            <FormField label="To" htmlFor="report_to" className="w-40">
                <TextInput id="report_to" type="date" value={to} onChange={(e) => onToChange(e.target.value)} />
            </FormField>
            <button type="button" onClick={onApply} className={BUTTON_ACCENT}>
                <Icon name="filter" className="mr-2" />
                Apply
            </button>
            {multiExport ? (
                <div className="ml-auto">
                    <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={!!menu}
                        onClick={(event) => (menu ? setMenu(null) : openMenu(event))}
                        className={BUTTON}
                    >
                        <Icon name="download" className="mr-2" />
                        Export CSV
                        <Icon name="chevron-down" className="ml-2 text-xs" />
                    </button>
                    <ContextMenu
                        position={menu}
                        onClose={() => setMenu(null)}
                        items={exportTypes.map(({ type, label, icon }) => ({
                            label: exporting === type ? `${label} …` : label,
                            icon: iconComponent(icon),
                            onSelect: () => exportCsv(type),
                        }))}
                    />
                </div>
            ) : (
                exportType && (
                    <button type="button" onClick={() => exportCsv()} className={`${BUTTON} ml-auto`}>
                        <Icon name="download" className="mr-2" />
                        Export CSV
                    </button>
                )
            )}
        </div>
    );
}
