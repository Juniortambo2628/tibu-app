import { useForm } from '@inertiajs/react';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';
import FormField from '@/Ui/FormField';
import Icon from '@/Ui/Icon';
import Notice from '@/Ui/Notice';
import TextInput from '@/Ui/TextInput';

/** Joining a video appointment, and for staff its Google Meet link. */
export default function CallPanel({ appointmentId, call }) {
    const { data, setData, patch, errors, processing } = useForm({ meeting_url: call.meeting_url || '' });

    return (
        <div className="mt-4 space-y-4">
            {call.join_url && (
                <a href={call.join_url} target="_blank" rel="noopener noreferrer" className={BUTTON_ACCENT}>
                    <Icon name="video" className="mr-2" />
                    Join call
                </a>
            )}
            {call.can_edit && (
                <>
                    {!call.meeting_url && !call.doctor_has_link && (
                        <Notice tone="warning">
                            This call has no Google Meet link yet, so nobody can join. Add one below, or ask the doctor
                            to save theirs under Profile, Calls and calendar.
                        </Notice>
                    )}
                    <form
                        className="flex flex-wrap items-end gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            patch(route('appointments.meeting-link', appointmentId), { preserveScroll: true });
                        }}
                    >
                        <FormField
                            label="Google Meet link for this visit"
                            htmlFor="meeting_url"
                            error={errors.meeting_url}
                            className="min-w-64 flex-1"
                        >
                            <TextInput
                                id="meeting_url"
                                value={data.meeting_url}
                                onChange={(event) => setData('meeting_url', event.target.value)}
                                placeholder={
                                    call.doctor_has_link
                                        ? 'Empty: the doctor’s own link is used'
                                        : 'https://meet.google.com/abc-defg-hij'
                                }
                            />
                        </FormField>
                        <button type="submit" className={BUTTON} disabled={processing}>
                            Save
                        </button>
                    </form>
                </>
            )}
        </div>
    );
}
