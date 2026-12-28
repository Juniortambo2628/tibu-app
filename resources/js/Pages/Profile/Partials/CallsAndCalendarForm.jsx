import { router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON, PrimaryButton } from '@/Ui/Buttons';
import DashboardPanel from '@/Ui/DashboardPanel';
import FormField from '@/Ui/FormField';
import Notice from '@/Ui/Notice';
import TextInput from '@/Ui/TextInput';
import { formatDateTime } from '@/Utils/dateUtils';

const keep = { preserveScroll: true };

/** A doctor's Google Meet link, and their calendar in both directions. */
export default function CallsAndCalendarForm() {
    const { calendar } = usePage().props;
    const confirmAction = useConfirmAction();
    const [copied, setCopied] = useState(false);
    const meet = useForm({ meet_url: calendar.meet_url || '' });
    const busy = useForm({ busy_url: '' });

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(calendar.feed_url);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    const replaceFeed = async () => {
        if (await confirmAction('Make a new link? Calendars using the current one stop updating.')) {
            setCopied(false);
            router.post(route('profile.calendar.feed'), {}, keep);
        }
    };

    return (
        <div className="space-y-6">
            <DashboardPanel title="Video calls" icon="video" bodyClassName="p-4">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        meet.patch(route('profile.calendar.meet'), keep);
                    }}
                >
                    <p className="mb-4 text-sm text-muted">
                        In Google Meet, choose <strong>New meeting</strong>, then{' '}
                        <strong>Create a meeting for later</strong>, and paste the link here. It is used for your video
                        appointments that have no link of their own. The same link serves every patient, so let people
                        in one at a time.
                    </p>
                    <FormField label="Your Google Meet link" htmlFor="meet_url" error={meet.errors.meet_url}>
                        <TextInput
                            id="meet_url"
                            value={meet.data.meet_url}
                            onChange={(event) => meet.setData('meet_url', event.target.value)}
                            placeholder="https://meet.google.com/abc-defg-hij"
                        />
                    </FormField>
                    <PrimaryButton className="mt-4" disabled={meet.processing}>
                        Save link
                    </PrimaryButton>
                </form>
            </DashboardPanel>

            <DashboardPanel title="See Tibu in your calendar" icon="calendar-check" bodyClassName="p-4">
                <p className="mb-4 text-sm text-muted">
                    Add this private link to your calendar to see your appointments there. In Google Calendar on a
                    computer: <strong>Other calendars</strong>, <strong>+</strong>, <strong>From URL</strong>. It shows
                    times only, never a patient’s name. Google can take several hours to pick up a change, so check Tibu
                    for today’s list.
                </p>
                {calendar.feed_url ? (
                    <>
                        <FormField label="Your private calendar link" htmlFor="feed_url">
                            <TextInput
                                id="feed_url"
                                value={calendar.feed_url}
                                readOnly
                                onFocus={(event) => event.target.select()}
                            />
                        </FormField>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <button type="button" className={BUTTON} onClick={copy}>
                                {copied ? 'Copied' : 'Copy link'}
                            </button>
                            <button type="button" className={BUTTON} onClick={replaceFeed}>
                                Make a new link
                            </button>
                            <button
                                type="button"
                                className={BUTTON}
                                onClick={() => router.delete(route('profile.calendar.feed.stop'), keep)}
                            >
                                Turn off
                            </button>
                        </div>
                    </>
                ) : (
                    <button
                        type="button"
                        className={BUTTON}
                        onClick={() => router.post(route('profile.calendar.feed'), {}, keep)}
                    >
                        Make my link
                    </button>
                )}
            </DashboardPanel>

            <DashboardPanel title="Block times you are busy" icon="calendar-xmark" bodyClassName="p-4">
                <p className="mb-4 text-sm text-muted">
                    Connect your own calendar and Tibu stops offering the times you are busy. In Google Calendar on a
                    computer: <strong>Settings</strong>, your calendar, <strong>Integrate calendar</strong>,{' '}
                    <strong>Secret address in iCal format</strong>. Outlook and Apple calendar links work too. Tibu
                    checks every 15 minutes and keeps the times only, not what your events are.
                </p>
                {calendar.busy_connected ? (
                    <>
                        <Notice tone={calendar.busy_error ? 'warning' : 'success'}>
                            {calendar.busy_error ? `${calendar.busy_error} ` : 'Connected. '}
                            {calendar.busy_checked_at && `Last read ${formatDateTime(calendar.busy_checked_at)}.`}
                        </Notice>
                        <button
                            type="button"
                            className={`${BUTTON} mt-4`}
                            onClick={() => router.delete(route('profile.calendar.busy.stop'), keep)}
                        >
                            Disconnect
                        </button>
                    </>
                ) : (
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            busy.post(route('profile.calendar.busy'), { ...keep, onSuccess: () => busy.reset() });
                        }}
                    >
                        <FormField
                            label="Your calendar’s private link"
                            htmlFor="busy_url"
                            error={busy.errors.busy_url}
                            required
                        >
                            <TextInput
                                id="busy_url"
                                value={busy.data.busy_url}
                                onChange={(event) => busy.setData('busy_url', event.target.value)}
                                placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
                                autoComplete="off"
                            />
                        </FormField>
                        <PrimaryButton className="mt-4" disabled={busy.processing}>
                            {busy.processing ? 'Reading…' : 'Connect'}
                        </PrimaryButton>
                    </form>
                )}
            </DashboardPanel>
        </div>
    );
}
