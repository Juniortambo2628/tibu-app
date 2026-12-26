import { buttonClass } from '@okjt/ui';
import { cx } from '@/Ui/tones';

/*
 * The kit's buttons (@okjt/ui buttonClass). In the kit `secondary` is the
 * accent button (Tibu's primary action), `primary` the quiet one beside it,
 * and `danger` the red-lettered one its own confirm dialog uses.
 */

/**
 * The same looks as classes, for a link that looks like a button
 * (`<Link className={BUTTON_SM}>`). Kept out of `className={…}` so the
 * class check reads only real class names.
 */
export const BUTTON = buttonClass();
export const BUTTON_SM = buttonClass({ size: 'sm' });
export const BUTTON_ACCENT = buttonClass({ variant: 'secondary' });
export const BUTTON_ACCENT_SM = buttonClass({ variant: 'secondary', size: 'sm' });
export const BUTTON_BLOCK = cx(buttonClass({ fullWidth: true }), 'justify-center');
export const BUTTON_DANGER = buttonClass({ variant: 'danger' });
export const BUTTON_DANGER_SM = buttonClass({ variant: 'danger', size: 'sm' });

/** The main action (Save, Publish…): the accent button. */
export function PrimaryButton({ className = '', type = 'submit', children, ...props }) {
    const classes = buttonClass({ variant: 'secondary', className });
    return (
        <button {...props} type={type} className={classes}>
            {children}
        </button>
    );
}

/** An action that removes or can't be undone. */
export function DangerButton({ type = 'button', className = '', children, ...props }) {
    const classes = buttonClass({ variant: 'danger', className });
    return (
        <button {...props} type={type} className={classes}>
            {children}
        </button>
    );
}

/** A quiet action beside the main one. */
export function SecondaryButton({ type = 'button', className = '', children, ...props }) {
    return (
        <button {...props} type={type} className={buttonClass({ className })}>
            {children}
        </button>
    );
}
