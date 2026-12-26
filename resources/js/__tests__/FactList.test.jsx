import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import FactList from '@/Ui/FactList';

describe('FactList', () => {
    it('skips empty values by default', () => {
        render(
            <FactList
                items={[
                    { label: 'Provider', value: 'AAR' },
                    { label: 'Member ID', value: '' },
                ]}
            />,
        );
        expect(screen.getByText('AAR')).toBeInTheDocument();
        expect(screen.queryByText('Member ID')).toBeNull();
    });

    it('shows a fallback for empty values when asked', () => {
        render(
            <FactList
                variant="compact"
                showEmpty
                items={[
                    { label: 'Next of kin', value: null, fallback: 'Not specified' },
                    { label: 'Contact line', value: undefined },
                ]}
            />,
        );
        expect(screen.getByText('Not specified')).toBeInTheDocument();
        expect(screen.getByText('—')).toBeInTheDocument();
    });
});
