import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { formatDateTime } from '@/Utils/dateUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON, BUTTON_ACCENT, BUTTON_DANGER } from '@/Ui/Buttons';
import FormField from '@/Ui/FormField';
import StatusBadge from '@/Ui/StatusBadge';
import TextArea from '@/Ui/TextArea';
import Icon from '@/Ui/Icon';

export default function Show({ message, auth }) {
    const confirmAction = useConfirmAction();
    const deleteMessage = async () => {
        if (await confirmAction('Delete this message?')) {
            router.delete(route('admin.messages.destroy', message.contact_message_id));
        }
    };

    const { data, setData, post, processing, errors, reset } = useForm({
        reply_message: '',
    });

    const submitReply = (e) => {
        e.preventDefault();
        post(route('admin.messages.reply', message.contact_message_id), {
            onSuccess: () => reset('reply_message'),
        });
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            headerTitle="Message"
            breadcrumbs={[
                { label: 'Messages', url: route('admin.messages.index') },
                { label: 'View', active: true },
            ]}
        >
            <Head title="Message" />

            <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl bg-surface border border-tone-100">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-tone-100 p-6">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-50 text-sky-700">
                            <Icon name="user" className="text-lg" />
                        </span>
                        <div>
                            <h2 className="mb-0 text-base font-semibold text-ink">{message.name}</h2>
                            <a href={`mailto:${message.email}`} className="text-sm text-muted hover:text-accent">
                                {message.email}
                            </a>
                        </div>
                    </div>
                    <div className="text-right">
                        <StatusBadge status={message.status} className="mb-1" />
                        <div className="text-xs text-muted">{formatDateTime(message.created_at)}</div>
                    </div>
                </div>
                <div className="p-6">
                    <div className="mb-6 min-h-50 whitespace-pre-wrap rounded-xl bg-tint p-6 text-base text-body">
                        {message.message}
                    </div>

                    {message.reply ? (
                        <section
                            aria-label="Reply"
                            className="mb-6 rounded-xl border border-emerald-100 bg-emerald-50 p-6"
                        >
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">
                                        <Icon name="check" />
                                    </span>
                                    <span className="font-semibold text-emerald-800">Reply sent</span>
                                    <span className="text-sm text-muted">
                                        by{' '}
                                        {message.replier
                                            ? `${message.replier.first_name} ${message.replier.last_name}`
                                            : 'Administrator'}
                                    </span>
                                </div>
                                <div className="text-sm text-muted">{formatDateTime(message.replied_at)}</div>
                            </div>
                            <div className="whitespace-pre-wrap text-ink">{message.reply}</div>
                        </section>
                    ) : (
                        <form onSubmit={submitReply} className="mb-6 rounded-xl border border-tone-100 bg-tint p-6">
                            <FormField
                                label="Write a reply"
                                htmlFor="reply_message"
                                className=""
                                hint="The reply is emailed to the sender when mail is configured."
                                error={errors.reply_message}
                            >
                                <TextArea
                                    id="reply_message"
                                    value={data.reply_message}
                                    onChange={(e) => setData('reply_message', e.target.value)}
                                    rows={5}
                                    invalid={!!errors.reply_message}
                                    placeholder="Type your response here…"
                                    required
                                />
                            </FormField>
                            <div className="mt-4 flex justify-end">
                                <button type="submit" className={BUTTON_ACCENT} disabled={processing}>
                                    <Icon
                                        name={processing ? 'spinner' : 'paper-plane'}
                                        className={processing ? 'mr-2 animate-spin' : 'mr-2'}
                                    />
                                    {processing ? 'Sending…' : 'Send reply'}
                                </button>
                            </div>
                        </form>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <Link href={route('admin.messages.index')} className={BUTTON}>
                            <Icon name="arrow-left" className="mr-2" /> All messages
                        </Link>
                        <div className="flex flex-wrap gap-2">
                            {!message.reply && (
                                <a href={`mailto:${message.email}?subject=Re: Your inquiry`} className={BUTTON}>
                                    <Icon name="envelope" className="mr-2" /> Reply in your email app
                                </a>
                            )}
                            <button type="button" onClick={deleteMessage} className={BUTTON_DANGER}>
                                <Icon name="trash" className="mr-2" /> Delete
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
