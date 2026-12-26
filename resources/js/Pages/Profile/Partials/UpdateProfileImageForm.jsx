import { useRef, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import InputError from '@/Ui/InputError';
import DashboardPanel from '@/Ui/DashboardPanel';
import UserAvatar from '@/Ui/UserAvatar';
import { BUTTON_ACCENT_SM, BUTTON_DANGER_SM, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function UpdateProfileImageForm({ className = '' }) {
    const user = usePage().props.auth.user;
    const fileInputRef = useRef();
    const [previewUrl, setPreviewUrl] = useState(null);

    const { setData, post, processing, errors, recentlySuccessful, reset } = useForm({
        image: null,
    });

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setData('image', file);
            const reader = new FileReader();
            reader.onloadend = () => setPreviewUrl(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('profile.image.update'), {
            forceFormData: true,
            onSuccess: () => {
                setPreviewUrl(null);
                reset();
            },
        });
    };

    const triggerFileInput = () => fileInputRef.current?.click();

    const clearPreview = () => {
        setPreviewUrl(null);
        setData('image', null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <DashboardPanel
            title="Profile photo"
            icon="camera"
            headerVariant="section"
            className={className}
            bodyClassName="p-4"
        >
            <form onSubmit={submit}>
                <div className="flex flex-col md:flex-row items-center gap-4">
                    <div className="relative shrink-0">
                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt="New photo preview"
                                className="h-30 w-30 rounded-full border-3 border-white object-cover shadow-lg"
                            />
                        ) : (
                            <UserAvatar user={user} size="2xl" className="shadow-lg" />
                        )}
                        {previewUrl && (
                            <button
                                aria-label="Remove photo"
                                type="button"
                                onClick={clearPreview}
                                className={cx(BUTTON_DANGER_SM, 'absolute right-0 top-0 h-7 w-7 justify-center p-0')}
                            >
                                <Icon name="times" className="text-xs" />
                            </button>
                        )}
                    </div>

                    <div className="grow text-center md:text-left">
                        <p className="text-muted text-sm mb-4 md:mb-2">
                            Upload a square JPG or PNG, maximum 2 MB. This photo appears across the system.
                        </p>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            className="hidden"
                            accept="image/*"
                            aria-label="Profile photo"
                        />
                        <div className="flex flex-wrap justify-center md:justify-start gap-2">
                            <button type="button" onClick={triggerFileInput} className={BUTTON_SM}>
                                <Icon name="upload" className="mr-2" />
                                Choose photo
                            </button>
                            {previewUrl && (
                                <button type="submit" disabled={processing} className={BUTTON_ACCENT_SM}>
                                    {processing ? (
                                        <Icon name="spinner" className="animate-spin mr-2" />
                                    ) : (
                                        <Icon name="save" className="mr-2" />
                                    )}
                                    Save photo
                                </button>
                            )}
                        </div>
                        <InputError message={errors.image} className="mt-2" />
                        {recentlySuccessful && (
                            <div className="text-emerald-700 text-xs font-semibold mt-2">
                                <Icon name="check-circle" className="mr-1" />
                                Photo updated.
                            </div>
                        )}
                    </div>
                </div>
            </form>
        </DashboardPanel>
    );
}
