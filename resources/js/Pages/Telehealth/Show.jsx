import Notice from '@/Ui/Notice';
import Checkbox from '@/Ui/Checkbox';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import { useRef, useEffect } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { formatDateTime } from '@/Utils/dateUtils';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import { cx } from '@/Ui/tones';

export default function Show({ consent, auth }) {
    const isDoctor = auth.user.role === 'doctor';

    const { data, setData, post, processing } = useForm({
        doctor_name: consent.doctor_name || `Dr. ${auth.user.last_name}`,
        doctor_signature: '',
        verbal_consent_obtained: consent.verbal_consent_obtained || false,
    });

    const canvasRef = useRef(null);
    const isDrawingRef = useRef(false);
    const lastPosRef = useRef({ x: 0, y: 0 });

    useEffect(() => {
        if (!isDoctor || consent.doctor_signature_path) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }, [isDoctor, consent.doctor_signature_path]);

    const getCoordinates = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        if (e.touches && e.touches.length > 0) {
            return {
                x: e.touches[0].clientX - rect.left,
                y: e.touches[0].clientY - rect.top,
            };
        }
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const startDrawing = (e) => {
        e.preventDefault();
        isDrawingRef.current = true;
        const pos = getCoordinates(e);
        lastPosRef.current = pos;
    };

    const draw = (e) => {
        if (!isDrawingRef.current) return;
        e.preventDefault();
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const pos = getCoordinates(e);

        ctx.beginPath();
        ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();

        lastPosRef.current = pos;
    };

    const stopDrawing = () => {
        if (!isDrawingRef.current) return;
        isDrawingRef.current = false;
        const canvas = canvasRef.current;
        const dataUrl = canvas.toDataURL();
        setData('doctor_signature', dataUrl);
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setData('doctor_signature', '');
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('telehealth.admin.sign-doctor', consent.id), {
            onSuccess: () => {
                toast.success('Consent successfully counter-signed / updated!');
                clearCanvas();
            },
            onError: () => {
                toast.error('Failed to save doctor signature.');
            },
        });
    };

    return (
        <AuthenticatedLayout
            headerTitle="Telehealth Consent Sheet"
            breadcrumbs={[
                { label: 'Telehealth', url: route('telehealth.admin.index') },
                { label: `Consent #${consent.id}`, active: true },
            ]}
        >
            <Head title={`Telehealth Consent - ${consent.patient_name}`} />
            <Toaster position="top-right" />

            <div className="py-6">
                <div className="tibu-row gap-x-6">
                    <div className="col-span-12 lg:col-span-8">
                        <div className="tibu-card border-0 shadow-sm rounded-2xl bg-surface p-6 lg:p-12 mb-6">
                            <div className="flex items-center justify-between mb-6 border-b border-tone-100 pb-4">
                                <div>
                                    <h4 className="font-semibold text-ink mb-1">Telehealth Consent Form</h4>
                                    <p className="text-muted text-sm mb-0">
                                        Form ID: THC-{consent.id} | Signed on {formatDateTime(consent.signed_at)}
                                    </p>
                                </div>
                                <span
                                    className={`inline-flex items-center text-xs rounded-full px-4 py-2 font-semibold ${consent.doctor_signature_path ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                                >
                                    {consent.doctor_signature_path ? 'Fully Executed' : 'Doctor Sign Off Pending'}
                                </span>
                            </div>

                            <div className="tibu-row gap-6 mb-6">
                                <div className="col-span-12 md:col-span-4">
                                    <div className="text-sm text-muted font-semibold">Patient Name</div>
                                    <div className="font-semibold text-ink text-lg mt-1">{consent.patient_name}</div>
                                </div>
                                <div className="col-span-12 md:col-span-4">
                                    <div className="text-sm text-muted font-semibold">Email Address</div>
                                    <div className="font-semibold text-ink text-lg mt-1">{consent.patient_email}</div>
                                </div>
                                <div className="col-span-12 md:col-span-4">
                                    <div className="text-sm text-muted font-semibold">Phone Number</div>
                                    <div className="font-semibold text-ink text-lg mt-1">{consent.patient_phone}</div>
                                </div>
                            </div>

                            <div className="bg-tint rounded-2xl p-6 mb-6">
                                <h6 className="font-semibold text-ink mb-4 border-b border-tone-100 pb-2">
                                    Accepted Consent Terms
                                </h6>
                                <div className="text-sm text-muted">
                                    All 10 legal telehealth consent clauses were read, verified, and accepted by the
                                    patient on submission of this document.
                                </div>
                            </div>

                            <div
                                className="border border-tone-100 rounded-2xl p-6 text-center bg-tint"
                                style={{ maxWidth: '300px' }}
                            >
                                <div className="text-sm text-muted font-semibold mb-2">Patient Digital Signature</div>
                                {consent.patient_signature_path ? (
                                    <img
                                        src={consent.patient_signature_path}
                                        alt="Patient Signature"
                                        className="h-auto max-w-full rounded-lg border border-tone-100 bg-surface p-2"
                                    />
                                ) : (
                                    <div className="text-muted italic">No signature recorded</div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-4">
                        <div className="tibu-card border-0 shadow-sm rounded-2xl bg-surface p-6">
                            <h5 className="font-semibold mb-4">Staff / Doctor Verification</h5>

                            {consent.doctor_name && consent.doctor_signature_path ? (
                                <div className="space-y-4">
                                    <Notice tone="success">
                                        This telehealth consent form has been verified and fully signed off.
                                    </Notice>
                                    <div>
                                        <div className="text-sm text-muted font-semibold">Verifying Clinician</div>
                                        <div className="font-semibold text-ink">{consent.doctor_name}</div>
                                    </div>
                                    <div
                                        className="border border-tone-100 rounded-lg bg-tint p-2 mt-2"
                                        style={{ maxWidth: '250px' }}
                                    >
                                        <img
                                            src={consent.doctor_signature_path}
                                            alt="Doctor Signature"
                                            className="h-auto max-w-full"
                                        />
                                    </div>
                                </div>
                            ) : isDoctor ? (
                                <form onSubmit={handleSubmit}>
                                    <div className="mb-4">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Clinician Name
                                        </label>
                                        <TextInput
                                            type="text"
                                            value={data.doctor_name}
                                            onChange={(e) => setData('doctor_name', e.target.value)}
                                            required
                                        />
                                    </div>

                                    <Checkbox
                                        id="verbalConsent"
                                        className="mb-6"
                                        labelClassName="font-semibold"
                                        label="Verbal consent confirmed and checked"
                                        checked={data.verbal_consent_obtained}
                                        onChange={(e) => setData('verbal_consent_obtained', e.target.checked)}
                                    />

                                    <div className="mb-6">
                                        <label className="block text-sm font-medium text-ink mb-2">
                                            Draw Counter-Signature
                                        </label>
                                        <div className="border border-tone-100 rounded-lg bg-tint p-2 relative">
                                            <canvas
                                                ref={canvasRef}
                                                width="250"
                                                height="120"
                                                style={{
                                                    border: '1px dotted var(--color-line)',
                                                    borderRadius: '8px',
                                                    background: '#fff',
                                                    cursor: 'crosshair',
                                                    display: 'block',
                                                    width: '100%',
                                                    touchAction: 'none',
                                                }}
                                                onMouseDown={startDrawing}
                                                onMouseMove={draw}
                                                onMouseUp={stopDrawing}
                                                onMouseLeave={stopDrawing}
                                                onTouchStart={startDrawing}
                                                onTouchMove={draw}
                                                onTouchEnd={stopDrawing}
                                            />
                                            <div className="flex justify-end mt-2">
                                                <button type="button" className={BUTTON} onClick={clearCanvas}>
                                                    Clear
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={processing || !data.doctor_signature}
                                        className={cx(BUTTON_ACCENT, 'w-full justify-center')}
                                    >
                                        {processing ? 'Saving...' : 'Counter-Sign & Complete'}
                                    </button>
                                </form>
                            ) : (
                                <div className="text-muted text-sm">
                                    Only users logged in as Doctors can counter-sign telehealth consent agreements.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
