import { Badge } from '@okjt/ui';
import { formatLabel } from '@/Utils/formatUtils';
import { cx } from '@/Ui/tones';

/** Each workflow status: [the kit badge's tone, label]. */
const STATUSES = {
    // Appointments & Consultations
    completed: ['ok', 'Completed'],
    confirmed: ['info', 'Confirmed'],
    arrived: ['ok', 'Arrived'],
    vitals_recorded: ['ok', 'Vitals Recorded'],
    scheduled: ['info', 'Scheduled'],
    in_progress: ['info', 'In Progress'],
    pending: ['wait', 'Pending'],
    // Verification documents (Onboarding v2).
    uploaded: ['info', 'Uploaded'],
    extracted: ['info', 'Read'],
    accepted: ['ok', 'Accepted'],
    rejected: ['risk', 'Rejected'],
    setup: ['info', 'Setup'],
    in_review: ['wait', 'In review'],
    cancelled: ['risk', 'Cancelled'],
    no_show: ['neutral', 'No Show'],

    // Billing
    paid: ['ok', 'Paid'],
    unpaid: ['risk', 'Unpaid'],
    overdue: ['risk', 'Overdue'],
    partially_paid: ['info', 'Partial'],
    failed: ['risk', 'Failed'],
    refunded: ['neutral', 'Refunded'],

    // Labs & priorities
    processing: ['info', 'Processing'],
    awaiting_sample: ['wait', 'Awaiting Sample'],
    dispensed: ['ok', 'Dispensed'],
    pending_verification: ['info', 'Pending Verification'],
    verified: ['ok', 'Verified'],

    // Priority levels
    urgent: ['risk', 'Urgent'],
    emergency: ['risk', 'Emergency'],
    stat: ['risk', 'Stat'],
    high: ['wait', 'High'],
    routine: ['info', 'Routine'],
    normal: ['info', 'Normal'],

    // Generic
    active: ['ok', 'Active'],
    inactive: ['neutral', 'Inactive'],
    in_stock: ['ok', 'In Stock'],
    low_stock: ['risk', 'Low Stock'],
    out_of_stock: ['risk', 'Out of Stock'],

    // Contact Messages
    replied: ['ok', 'Replied'],
    read: ['neutral', 'Read'],

    // Purchase orders & blog
    ordered: ['info', 'Ordered'],
    received: ['ok', 'Received'],
    draft: ['neutral', 'Draft'],
    published: ['ok', 'Published'],

    // Control plane: facilities, onboarding requests, subscriptions, facility invoices
    suspended: ['wait', 'Suspended'],
    approved: ['ok', 'Approved'],
    declined: ['risk', 'Declined'],
    expired: ['neutral', 'Expired'],
    paused: ['wait', 'Paused'],
    open: ['info', 'Open'],
    void: ['neutral', 'Void'],
    retired: ['neutral', 'Retired'],
};

/**
 * A workflow status (an appointment's, an invoice's, a lab request's) as the
 * kit's badge: an outlined pill, the tone in a small line beside the label.
 * Unknown statuses show their own name.
 *
 *   <StatusBadge status={invoice.status} />
 */
export default function StatusBadge({ status, className = '' }) {
    if (!status) return null;

    const [tone, label] = STATUSES[String(status).toLowerCase()] ?? ['neutral', formatLabel(status)];

    return (
        <Badge tone={tone} className={cx('w-fit', className)}>
            {label}
        </Badge>
    );
}
