import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const visit = vi.fn();
vi.mock('@inertiajs/react', () => ({ router: { visit: (...args) => visit(...args) } }));

const { default: UnifiedToolbar, loadsWholePage, actionVariants } = await import('@/Ui/UnifiedToolbar');

afterEach(() => visit.mockReset());

describe('UnifiedToolbar', () => {
    it("visits an action's page", async () => {
        render(<UnifiedToolbar actions={[{ label: 'New patient', icon: 'plus', href: '/f/demo/patients/create' }]} />);

        await userEvent.click(screen.getByRole('button', { name: 'New patient' }));
        expect(visit).toHaveBeenCalledWith('/f/demo/patients/create');
    });

    it('loads exports, downloads and print views as a whole page, not as a visit', () => {
        expect(loadsWholePage('/f/demo/invoices/export/csv')).toBe(true);
        expect(loadsWholePage('/f/demo/lab/results/4/download')).toBe(true);
        expect(loadsWholePage('/f/demo/payments/9/print')).toBe(true);
        expect(loadsWholePage('/f/demo/invoices/12/pdf')).toBe(true);
        expect(loadsWholePage('/f/demo/patients/print-cards?ids=1,2')).toBe(true);
        expect(loadsWholePage('/f/demo/patients/create')).toBe(false);
        expect(loadsWholePage('/f/demo/prints-and-exports-report')).toBe(false);
    });

    it('accents one main action: a coloured one, or else the last uncoloured one', () => {
        expect(actionVariants([{ label: 'Vitals' }, { label: 'Visit', color: 'pink' }, { label: 'Edit' }])).toEqual([
            'primary',
            'secondary',
            'primary',
        ]);
        expect(actionVariants([{ label: 'Import', color: 'light' }, { label: 'Register' }])).toEqual([
            'primary',
            'secondary',
        ]);
        expect(actionVariants([{ label: 'Void', color: 'danger' }, { label: 'Edit' }, { label: 'Pay' }])).toEqual([
            'danger',
            'primary',
            'secondary',
        ]);
    });

    it('filters with the kit panel and gives the page its own value back', async () => {
        const onChange = vi.fn();
        render(
            <UnifiedToolbar
                filterGroups={[
                    {
                        id: 'doctor',
                        label: 'Doctor',
                        value: '',
                        onChange,
                        options: [{ label: 'Dr. Otieno', value: 7 }],
                    },
                ]}
            />,
        );

        await userEvent.click(screen.getByRole('button', { name: /filters/i }));
        expect(screen.getByRole('radio', { name: /all doctor/i })).toHaveAttribute('aria-checked', 'true');
        await userEvent.click(screen.getByRole('radio', { name: /dr\. otieno/i }));
        expect(onChange).toHaveBeenCalledWith(7);
    });

    it('shows the selection and its bulk actions in place of the page actions', async () => {
        const archive = vi.fn();
        const cleared = vi.fn();
        window.addEventListener('toolbar-clear-selection', cleared);
        render(
            <UnifiedToolbar
                actions={[{ label: 'New patient', href: '/f/demo/patients/create' }]}
                bulkActions={[{ label: 'Archive', icon: 'archive', onClick: archive }]}
                selectionCount={3}
            />,
        );

        expect(screen.queryByRole('button', { name: 'New patient' })).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
        expect(archive).toHaveBeenCalled();

        expect(screen.getByText('3 selected')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
        expect(cleared).toHaveBeenCalled();
        window.removeEventListener('toolbar-clear-selection', cleared);
    });
});
