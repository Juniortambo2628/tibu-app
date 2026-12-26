import { formatLabel } from '@/Utils/formatUtils';
import { CHIP } from '@/Ui/Tag';
import { CHIP_TONES, cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** Each workflow status: [tone, icon (Ui/Icon), label]. */
const STATUSES = {
    // Appointments & Consultations
    completed: ['success', 'check-circle', 'Completed'],
    confirmed: ['info', 'calendar-check', 'Confirmed'],
    arrived: ['success', 'door-open', 'Arrived'],
    vitals_recorded: ['success', 'heartbeat', 'Vitals Recorded'],
    scheduled: ['brand', 'calendar-alt', 'Scheduled'],
    in_progress: ['brand', 'hourglass-half', 'In Progress'],
    pending: ['warning', 'clock', 'Pending'],
    // Verification documents (Onboarding v2).
    uploaded: ['info', 'cloud-arrow-up', 'Uploaded'],
    extracted: ['info', 'magnifying-glass', 'Read'],
    accepted: ['success', 'check-circle', 'Accepted'],
    rejected: ['danger', 'circle-xmark', 'Rejected'],
    setup: ['info', 'hourglass-half', 'Setup'],
    in_review: ['warning', 'user-check', 'In review'],
    cancelled: ['danger', 'times-circle', 'Cancelled'],
    no_show: ['neutral', 'user-slash', 'No Show'],

    // Billing
    paid: ['success', 'money-bill-wave', 'Paid'],
    unpaid: ['danger', 'exclamation-circle', 'Unpaid'],
    overdue: ['solid-danger', 'history', 'Overdue'],
    partially_paid: ['info', 'file-invoice-dollar', 'Partial'],
    failed: ['danger', 'times-circle', 'Failed'],
    refunded: ['neutral', 'undo', 'Refunded'],

    // Labs & priorities
    processing: ['info', 'flask', 'Processing'],
    awaiting_sample: ['warning', 'vial', 'Awaiting Sample'],
    dispensed: ['success', 'prescription-bottle', 'Dispensed'],
    pending_verification: ['info', 'history', 'Pending Verification'],
    verified: ['success', 'check-double', 'Verified'],

    // Priority levels
    urgent: ['danger', 'bolt', 'Urgent'],
    emergency: ['solid-danger', 'bolt', 'Emergency'],
    stat: ['solid-ink', 'bolt', 'Stat'],
    high: ['warning', 'bolt', 'High'],
    routine: ['info', 'bolt', 'Routine'],
    normal: ['info', 'bolt', 'Normal'],

    // Generic
    active: ['success', 'toggle-on', 'Active'],
    inactive: ['neutral', 'toggle-off', 'Inactive'],
    in_stock: ['success', 'box', 'In Stock'],
    low_stock: ['danger', 'exclamation-triangle', 'Low Stock'],
    out_of_stock: ['danger', 'ban', 'Out of Stock'],

    // Contact Messages
    replied: ['success', 'reply', 'Replied'],
    read: ['neutral', 'envelope-open', 'Read'],

    // Purchase orders & blog
    ordered: ['info', 'truck', 'Ordered'],
    received: ['success', 'box-open', 'Received'],
    draft: ['neutral', 'clock', 'Draft'],
    published: ['success', 'check-circle', 'Published'],

    // Control plane: facilities, onboarding requests, subscriptions, facility invoices
    suspended: ['warning', 'pause-circle', 'Suspended'],
    approved: ['success', 'check-circle', 'Approved'],
    declined: ['danger', 'times-circle', 'Declined'],
    expired: ['neutral', 'hourglass-end', 'Expired'],
    paused: ['warning', 'pause-circle', 'Paused'],
    open: ['info', 'file-invoice', 'Open'],
    void: ['neutral', 'ban', 'Void'],
    retired: ['neutral', 'archive', 'Retired'],
};

/**
 * A workflow status (an appointment's, an invoice's, a lab request's) as the
 * kit's chip, with its icon and label. Unknown statuses show their own name.
 *
 *   <StatusBadge status={invoice.status} />
 */
export default function StatusBadge({ status, className = '' }) {
    if (!status) return null;

    const [tone, icon, label] = STATUSES[String(status).toLowerCase()] ?? [
        'neutral',
        'info-circle',
        formatLabel(status),
    ];

    return (
        <span className={cx(CHIP, CHIP_TONES[tone], className)}>
            <Icon name={icon} className="text-[0.85em]" />
            <span>{label}</span>
        </span>
    );
}
