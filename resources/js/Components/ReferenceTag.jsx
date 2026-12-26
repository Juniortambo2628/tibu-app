import { formatReferenceType, getReferenceIcon } from '@/Components/EntityReferencePicker';
import Icon from '@/Ui/Icon';

/**
 * ReferenceTag — A single attached-reference chip.
 *
 * Used both as an input-area chip (the "+ Add reference" picker) and as a
 * row inside a message body. Variants:
 *   - 'input'   : pink filled chip with an X to remove (used in the composer)
 *   - 'message' : subtle, theme-aware chip used inside sent message bodies
 *
 * @param {object} props
 * @param {{ id, label, type }} props.reference
 * @param {'input' | 'message'} [props.variant='input']
 * @param {(reference) => void} [props.onRemove]
 * @param {boolean} [props.isOwnMessage=false]  (message variant only)
 */
const BASE = 'inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs font-semibold leading-tight';
const MESSAGE = {
    own: 'rounded-lg border border-white/25 bg-white/20 px-2 py-1 text-white',
    peer: 'rounded-lg border border-tone-100 bg-tint px-2 py-1 text-body',
};

export default function ReferenceTag({ reference, variant = 'input', onRemove, isOwnMessage = false }) {
    if (!reference) return null;

    const icon = getReferenceIcon(reference.type);
    const label = <span className="min-w-0 truncate">{reference.label}</span>;

    if (variant === 'message') {
        const side = isOwnMessage ? 'own' : 'peer';
        return (
            <span className={`${BASE} ${MESSAGE[side]}`} data-side={side} title={formatReferenceType(reference.type)}>
                <Icon name={icon} className="shrink-0" />
                {label}
            </span>
        );
    }

    return (
        <span
            className={`${BASE} rounded-full border border-accent/30 bg-accent/10 py-1 pl-2.5 pr-1.5 text-accent-strong`}
            title={formatReferenceType(reference.type)}
        >
            <Icon name={icon} className="shrink-0 opacity-75" />
            {label}
            {onRemove && (
                <button
                    type="button"
                    onClick={() => onRemove(reference)}
                    aria-label={`Remove ${reference.label} reference`}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full hover:bg-accent/15"
                >
                    <Icon name="times" />
                </button>
            )}
        </span>
    );
}
