import { CHIP_TONES, cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export const CHIP =
    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap';

/**
 * A small pill label for facts that aren't a workflow status: a patient's
 * gender, an allergy, a reference code, a count. Statuses use StatusBadge.
 *
 *   <Tag tone="danger" icon="allergies">Penicillin</Tag>
 *
 * tone: brand | success | warning | danger | info | neutral | purple
 */
export default function Tag({ tone = 'neutral', icon, className = '', children, ...props }) {
    return (
        <span className={cx(CHIP, CHIP_TONES[tone] ?? CHIP_TONES.neutral, className)} {...props}>
            {icon && <Icon name={icon} className="text-[0.85em]" />}
            {children}
        </span>
    );
}
