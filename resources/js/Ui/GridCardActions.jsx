import TableActions from '@/Ui/TableActions';
import { cx } from '@/Ui/tones';

/** The foot of a card in a grid view: the same row menu as the table's. */
export default function GridCardActions({ actions = [], className = '' }) {
    if (!actions?.filter(Boolean).length) return null;

    return (
        <div className={cx('mt-auto flex justify-end border-t border-tone-100 pt-3', className)}>
            <TableActions actions={actions} />
        </div>
    );
}
