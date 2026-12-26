import { Link } from '@inertiajs/react';
import { Spinner, buttonClass } from '@okjt/ui';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/**
 * The buttons at the end of a form or dialog, as the kit's: Cancel on the
 * left (a link, or a button with onCancel), any extra actions, then the main
 * action on the right. In a dialog put it in <ModalFooter>; at the end of a
 * full-page form pass `bar` to show it on a white bar like the dialog footer,
 * or `divided` for a hairline above it at the end of a card.
 *
 *   <FormActions submitLabel="Save patient" processing={processing} cancelHref={route('patients.index')} />
 *
 * tone="danger": the main action removes or voids something.
 */
export default function FormActions({
    submitLabel = 'Save',
    submitIcon,
    processing = false,
    disabled = false,
    cancelLabel = 'Cancel',
    cancelHref,
    onCancel,
    onSubmit,
    tone = 'primary',
    bar = false,
    divided = false,
    children,
    className = '',
}) {
    // In the slot with the page's own buttons: a kit part of its own.
    const submitClass = buttonClass({ variant: tone === 'danger' ? 'danger' : 'secondary', className: '' });

    const cancel = cancelHref ? (
        <Link href={cancelHref} className={buttonClass()}>
            {cancelLabel}
        </Link>
    ) : onCancel ? (
        <button type="button" className={buttonClass()} onClick={onCancel} disabled={processing}>
            {cancelLabel}
        </button>
    ) : null;

    return (
        <div
            className={cx(
                'flex w-full flex-wrap items-center gap-3',
                bar && 'rounded-2xl border border-tone-100 bg-surface px-4 py-3 shadow-sm sm:px-5',
                divided && 'mt-6 border-t border-tone-100 pt-4',
                className,
            )}
        >
            {cancel}
            <div className="ml-auto flex flex-wrap items-center gap-2">
                {children}
                {submitLabel && (
                    <button
                        type={onSubmit ? 'button' : 'submit'}
                        className={submitClass}
                        onClick={onSubmit}
                        disabled={processing || disabled}
                    >
                        {processing ? (
                            <Spinner size="sm" className="text-current" />
                        ) : (
                            submitIcon && <Icon name={submitIcon} />
                        )}
                        {submitLabel}
                    </button>
                )}
            </div>
        </div>
    );
}
