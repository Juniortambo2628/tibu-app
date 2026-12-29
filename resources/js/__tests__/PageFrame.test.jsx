import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';

vi.mock('@inertiajs/react', () => ({
    router: { visit: vi.fn() },
    Link: ({ children, href }) => <a href={href}>{children}</a>,
}));

const { default: PageFrame } = await import('@/Shell/PageFrame');
const { default: DashboardPanel } = await import('@/Ui/DashboardPanel');
const { default: DashboardSearch } = await import('@/Ui/DashboardSearch');
const { default: StatCardGrid } = await import('@/Ui/StatCardGrid');

const show = (children) =>
    render(
        <MemoryRouter>
            <PageFrame header={{ title: 'Patients' }}>{children}</PageFrame>
        </MemoryRouter>,
    );
const card = (container) => container.querySelector('.tibu-page');

beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.useRealTimers());

describe('PageFrame', () => {
    it('puts the first figures beside the title, four at most, and the rest on the card', () => {
        const items = ['A', 'B', 'C', 'D', 'E'].map((label, value) => ({ label, value }));
        const { container } = show(<StatCardGrid items={items} />);

        expect(within(card(container)).queryByText('A')).toBeNull();
        expect(screen.getByText('A')).toBeTruthy();
        expect(within(card(container)).getByText('E')).toBeTruthy();
    });

    it('keeps a second group of figures on the card', () => {
        const { container } = show(
            <>
                <StatCardGrid items={[{ label: 'First', value: 1 }]} />
                <StatCardGrid items={[{ label: 'Second', value: 2 }]} />
            </>,
        );

        expect(within(card(container)).queryByText('First')).toBeNull();
        expect(within(card(container)).getByText('Second')).toBeTruthy();
    });

    it('lists the panels of a page as its sections, all still on the page, and goes to one', async () => {
        const { container } = show(
            <>
                <DashboardPanel title="personal details">
                    <input aria-label="Name" />
                </DashboardPanel>
                <DashboardPanel title="contact">
                    <DashboardPanel title="inside">text</DashboardPanel>
                </DashboardPanel>
            </>,
        );

        const contact = await screen.findAllByRole('button', { name: 'Contact' });
        expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
        await userEvent.click(contact[0]);
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
        expect(within(card(container)).getByLabelText('Name')).toBeTruthy();
    });

    it('lets a page of one panel fill the card, with no list of sections', () => {
        const { container } = show(<DashboardPanel title="registry">rows</DashboardPanel>);

        expect(card(container).dataset.solo).toBe('true');
        expect(screen.queryByText('Sections')).toBeNull();
    });

    it('searches from the toolbar once the typing pauses', () => {
        vi.useFakeTimers();
        const onSubmit = vi.fn();
        show(<DashboardSearch placeholder="Search patients" value="" onSubmit={onSubmit} />);

        const field = screen.getByPlaceholderText('Search patients');
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        const type = (text) =>
            act(() => {
                setValue.call(field, text);
                field.dispatchEvent(new Event('input', { bubbles: true }));
            });
        type('Wan');
        type('Wanj');
        expect(onSubmit).not.toHaveBeenCalled();
        act(() => vi.advanceTimersByTime(500));
        expect(onSubmit.mock.calls).toEqual([['Wanj']]);
    });
});
