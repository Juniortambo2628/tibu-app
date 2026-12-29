import { useEffect } from 'react';
import { router } from '@inertiajs/react';
import { AdminFloatingToolbar } from '@okjt/dashboard';
import { usePageFrame } from '@/Shell/page';
import Icon, { iconComponent } from '@/Ui/Icon';

/** Tibu's action colours as the kit's button variants: the main action is the accent one. */
const VARIANTS = {
    primary: 'secondary',
    pink: 'secondary',
    success: 'secondary',
    info: 'secondary',
    warning: 'secondary',
    danger: 'danger',
};

/**
 * Each action's kit variant. A coloured action keeps its colour's variant.
 * The uncoloured ones are quiet, except that a toolbar with no accent action
 * makes its last uncoloured one the accent: the page's main action.
 */
export function actionVariants(actions) {
    const variants = actions.map((action) => (action.color ? (VARIANTS[action.color] ?? 'primary') : null));
    if (!variants.includes('secondary')) {
        const main = variants.lastIndexOf(null);
        if (main !== -1) variants[main] = 'secondary';
    }
    return variants.map((variant) => variant ?? 'primary');
}

/** Exports, downloads, PDFs and print views load as a whole page (a file, a print window); the rest are visits. */
export const loadsWholePage = (href) => /\/(export|download|print|pdf)(\b|[./-])/.test(href);

const go = (href) => {
    if (loadsWholePage(href)) window.location.assign(href);
    else router.visit(href);
};

/** A Tibu action ({ label, icon, href | onClick, color }) as the kit toolbar's. */
const kitAction = (action, index, variant) => ({
    id: `${index}-${action.label}`,
    label: action.label,
    icon: action.icon ? iconComponent(action.icon) : undefined,
    variant,
    disabled: action.disabled,
    onClick: action.href
        ? (event) => {
              action.onClick?.(event);
              go(action.href);
          }
        : (event) => action.onClick?.(event),
});

/**
 * A Tibu filter group as the kit's: its options, with "All …" first unless
 * the group has no empty choice. The kit keys options by string; the page
 * gets its own value back.
 */
function kitFilterGroup(group) {
    const options = (group.options ?? []).map((option) => ({ ...option, id: String(option.value ?? '') }));
    const hasEmpty = options.some((option) => option.id === '');
    if (group.allowEmpty !== false && !hasEmpty) {
        options.unshift({ id: '', value: '', label: group.emptyLabel || `All ${group.label?.toLowerCase() ?? ''}` });
    }
    return {
        id: group.id,
        label: group.label,
        value: String(group.value ?? ''),
        defaultValue: group.allowEmpty === false ? options[0]?.id : '',
        options,
        onChange: (id) => group.onChange?.(options.find((option) => option.id === id)?.value ?? id),
    };
}

/** A chip in the toolbar (the draft status). */
function Chip({ children, onClick, tone = 'bg-accent/10 text-accent-dark' }) {
    const Tag = onClick ? 'button' : 'span';
    return (
        <Tag
            type={onClick ? 'button' : undefined}
            onClick={onClick}
            className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${tone} ${onClick ? 'hover:brightness-95' : ''}`}
        >
            {children}
        </Tag>
    );
}

/**
 * The floating toolbar at the foot of a page: the kit's AdminFloatingToolbar
 * (its look, its "more" menu, its filter panel and list/grid switch, and the
 * button that hides it), with Tibu's props.
 *
 *   actions          [{ label, icon, href | onClick, color }]: the page's
 *                    actions; the first two or four show, the rest go under "More"
 *   filterGroups     [{ id, label, options: [{ label, value }], value, onChange,
 *                    emptyLabel?, allowEmpty? }]: the kit's filter panel
 *   viewMode, onViewModeChange   'list' | 'grid'
 *   bulkActions, selectionCount  while rows are selected, the kit's selection
 *                    bar: the count, the bulk actions and × (which sends the
 *                    'toolbar-clear-selection' event useSelectionState
 *                    listens for) in place of the page's actions
 *   autosaveStatus, drafts       a consultation's draft state
 *   standIn          the frame's own, for a page with a search and no toolbar
 *
 * The page's search (DashboardSearch) comes first on it.
 */
export default function UnifiedToolbar({
    actions,
    filterGroups,
    viewMode,
    onViewModeChange,
    bulkActions,
    selectionCount = 0,
    autosaveStatus,
    drafts = [],
    standIn = false,
    children,
}) {
    const frame = usePageFrame();
    const addToolbar = standIn ? null : frame?.addToolbar;
    useEffect(() => addToolbar?.(), [addToolbar]);

    const selecting = selectionCount > 0 && bulkActions?.some(Boolean);
    const kitActions = (list) => {
        const shown = (Array.isArray(list) ? list : []).filter(Boolean);
        const variants = actionVariants(shown);
        return shown.map((action, index) => kitAction(action, index, variants[index]));
    };
    const selection = selecting
        ? {
              label: `${selectionCount} selected`,
              actions: kitActions(bulkActions),
              onClear: () => window.dispatchEvent(new CustomEvent('toolbar-clear-selection')),
          }
        : null;

    const groups = (filterGroups ?? []).filter(Boolean).map(kitFilterGroup);
    const view =
        typeof onViewModeChange === 'function'
            ? { value: viewMode || 'list', options: ['list', 'grid'], onChange: onViewModeChange }
            : null;
    const filters = groups.length || view ? { groups, view } : null;

    const saving = autosaveStatus?.toLowerCase().includes('saving');
    const tools = (autosaveStatus || drafts.length > 0 || children) && (
        <>
            {autosaveStatus && (
                <Chip tone={saving ? 'bg-sky-50 text-sky-800' : 'bg-emerald-50 text-emerald-800'}>
                    <Icon name={saving ? 'sync' : 'check-circle'} className={saving ? 'animate-spin' : ''} />
                    {autosaveStatus}
                </Chip>
            )}
            {drafts.length > 0 && (
                <Chip onClick={() => window.dispatchEvent(new CustomEvent('show-draft-switcher'))}>
                    <Icon name="history" />
                    {drafts.length} {drafts.length === 1 ? 'draft' : 'drafts'}
                </Chip>
            )}
            {children && <div className="flex items-center gap-2">{children}</div>}
        </>
    );

    return (
        <AdminFloatingToolbar
            actions={kitActions(actions)}
            selection={selection}
            filters={filters}
            search={frame?.search ?? null}
            z="z-[1050]"
        >
            {tools || null}
        </AdminFloatingToolbar>
    );
}
