import { cx } from '@/Ui/tones';

/**
 * A bordered group of fields inside a form, dialog or view: a title, a line of
 * description, an optional control on the right, then its content.
 */
export default function FieldGroup({ title, description, aside, children, className = '' }) {
    return (
        <section className={cx('rounded-xl border border-line p-4', className)}>
            {(title || aside) && (
                <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                        {title && <h3 className="text-sm font-semibold text-ink">{title}</h3>}
                        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
                    </div>
                    {aside && <div>{aside}</div>}
                </div>
            )}
            {children}
        </section>
    );
}
