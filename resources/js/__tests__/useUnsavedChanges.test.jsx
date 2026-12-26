import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const handlers = {};
vi.mock('@inertiajs/react', () => ({
    router: {
        on: vi.fn((name, cb) => {
            handlers[name] = cb;
            return () => delete handlers[name];
        }),
        visit: vi.fn(),
    },
}));

const { router } = await import('@inertiajs/react');
const { ConfirmProvider } = await import('@/Hooks/useConfirmAction');
const { default: useUnsavedChanges } = await import('@/Hooks/useUnsavedChanges');

function Form({ dirty, data = { name: 'Jane' } }) {
    useUnsavedChanges(dirty, data);
    return <p>form</p>;
}

const visit = (extra = {}) => ({
    detail: { visit: { url: new URL('http://x/f/demo/patients'), method: 'get', ...extra } },
});

describe('useUnsavedChanges', () => {
    beforeEach(() => router.visit.mockClear());

    it('lets navigation through when nothing changed', () => {
        render(
            <ConfirmProvider>
                <Form dirty={false} />
            </ConfirmProvider>,
        );
        expect(handlers.before(visit())).toBeUndefined();
    });

    it('lets form submissions and partial reloads through', () => {
        render(
            <ConfirmProvider>
                <Form dirty />
            </ConfirmProvider>,
        );
        expect(handlers.before(visit({ method: 'put' }))).toBeUndefined();
        expect(handlers.before(visit({ only: ['notifications'] }))).toBeUndefined();
    });

    it('asks before leaving a dirty form, then continues the visit', async () => {
        render(
            <ConfirmProvider>
                <Form dirty />
            </ConfirmProvider>,
        );
        expect(handlers.before(visit())).toBe(false);
        await userEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
        expect(router.visit).toHaveBeenCalledWith('http://x/f/demo/patients', expect.any(Object));
    });

    it('treats a successful save as clean until the data changes', async () => {
        const { rerender } = render(
            <ConfirmProvider>
                <Form dirty data={{ name: 'Jane' }} />
            </ConfirmProvider>,
        );
        handlers.start({ detail: { visit: { method: 'put' } } });
        handlers.success({ detail: {} });
        await new Promise((r) => setTimeout(r, 5));
        expect(handlers.before(visit())).toBeUndefined();

        rerender(
            <ConfirmProvider>
                <Form dirty data={{ name: 'Janet' }} />
            </ConfirmProvider>,
        );
        expect(handlers.before(visit())).toBe(false);
    });
});
