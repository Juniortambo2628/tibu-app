import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useConfirmAction, { ConfirmProvider } from '@/Hooks/useConfirmAction';

function Asker({ onAnswer, options }) {
    const confirmAction = useConfirmAction();
    return (
        <button type="button" onClick={async () => onAnswer(await confirmAction(options))}>
            ask
        </button>
    );
}

function setup(options) {
    const answers = [];
    render(
        <ConfirmProvider>
            <Asker options={options} onAnswer={(a) => answers.push(a)} />
        </ConfirmProvider>,
    );
    return answers;
}

describe('useConfirmAction', () => {
    it('resolves true when confirmed', async () => {
        const answers = setup({ title: 'Delete this note?', confirmLabel: 'Delete' });
        await userEvent.click(screen.getByText('ask'));
        expect(await screen.findByText('Delete this note?')).toBeInTheDocument();
        const confirm = screen.getByRole('button', { name: 'Delete' });
        // The kit's danger button (@okjt/ui buttonClass): red lettering.
        expect(confirm).toHaveClass('text-red-600');
        await userEvent.click(confirm);
        expect(answers).toEqual([true]);
    });

    it('resolves false when cancelled', async () => {
        const answers = setup('Start processing this lab request?');
        await userEvent.click(screen.getByText('ask'));
        const confirm = await screen.findByRole('button', { name: 'Confirm' });
        // The kit's accent button: Tibu's main action.
        expect(confirm).toHaveClass('bg-accent');
        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(answers).toEqual([false]);
    });
});
