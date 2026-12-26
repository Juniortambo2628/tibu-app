import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { formatLabel } from '@/Utils/formatUtils';
import { Head, Link, useForm, router } from '@inertiajs/react';
import DashboardPanel from '@/Ui/DashboardPanel';
import StatCardGrid from '@/Ui/StatCardGrid';
import StatusBadge from '@/Ui/StatusBadge';
import PriorityBadge from '@/Ui/PriorityBadge';
import UserAvatar from '@/Ui/UserAvatar';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { RefBadge } from '@/Ui/TableCells';
import { formatDateTime, formatDateOnly } from '@/Utils/dateUtils';
import { useEffect, useState, useMemo } from 'react';

import { FilePond, registerPlugin } from 'react-filepond';
import 'filepond/dist/filepond.min.css';
import FilePondPluginImagePreview from 'filepond-plugin-image-preview';
import 'filepond-plugin-image-preview/dist/filepond-plugin-image-preview.css';
import Tag from '@/Ui/Tag';
import { BUTTON, BUTTON_ACCENT, BUTTON_SM } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import MetaGrid from '@/Ui/MetaGrid';
import Note from '@/Ui/Note';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

registerPlugin(FilePondPluginImagePreview);

const userName = (user) => {
    if (!user) return '—';
    const name = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    return name || '—';
};

export default function Show({ request, auth }) {
    const [files, setFiles] = useState([]);
    const [viewingAttachment, setViewingAttachment] = useState(null);

    const hasTemplate =
        request.test_type?.template &&
        Array.isArray(request.test_type.template) &&
        request.test_type.template.length > 0;
    const patientUser = request.patient?.user;
    const requestRef = request.request_number || `LAB-${request.request_id}`;

    const initialResults = {
        lab_results: request.results?.lab_results || (hasTemplate ? {} : ''),
        observations: request.results?.observations || '',
        conclusions: request.results?.conclusions || '',
        attachments: request.results?.attachments || [],
    };

    if (typeof request.results === 'string' || (request.results && request.results.general)) {
        initialResults.observations = request.results.general || request.results;
    }

    if (hasTemplate && typeof initialResults.lab_results !== 'object') {
        initialResults.lab_results = {};
        request.test_type.template.forEach((item) => {
            initialResults.lab_results[item.label] = '';
        });
    }

    const { data, setData, processing } = useForm({
        status: auth.user.role === 'lab_technician' ? 'pending_verification' : 'completed',
        results: initialResults,
    });

    const isLabTech = auth.user.role === 'lab_technician' || auth.user.role === 'admin';
    const isDoctorOrAdmin = ['doctor', 'admin'].includes(auth.user.role);
    // The results form shows (and autosaves) until the results are released.
    const isEditable = isLabTech && !['verified', 'completed', 'pending_verification'].includes(request.status);
    const storageKey = `lab_draft_${request.request_id}`;

    useEffect(() => {
        const savedDraft = localStorage.getItem(storageKey);
        if (savedDraft && isEditable) {
            try {
                const parsed = JSON.parse(savedDraft);
                setData('results', {
                    ...data.results,
                    ...parsed.results,
                });
            } catch (e) {
                console.error('Failed to recover draft', e);
            }
        }
    }, []);

    useEffect(() => {
        if (isEditable) {
            window.dispatchEvent(new CustomEvent('autosave', { detail: { status: 'saving' } }));

            const timeoutId = setTimeout(() => {
                try {
                    localStorage.setItem(
                        storageKey,
                        JSON.stringify({
                            results: data.results,
                            timestamp: new Date().getTime(),
                        }),
                    );
                    window.dispatchEvent(new CustomEvent('autosave', { detail: { status: 'saved' } }));
                } catch (e) {
                    console.warn('Autosave failed: Storage access blocked', e);
                }
            }, 1000);
            return () => clearTimeout(timeoutId);
        }
    }, [data.results]);

    const compressImage = (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 1200;
                    const MAX_HEIGHT = 1200;
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_WIDTH) {
                            height *= MAX_WIDTH / width;
                            width = MAX_WIDTH;
                        }
                    } else if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', 0.7));
                };
            };
        });
    };

    const submit = async (e, statusOverride = null) => {
        if (e && e.preventDefault) e.preventDefault();
        const filePromises = files.map(async (fileItem) => {
            const file = fileItem.file;
            let fileData = null;
            if (file.type.startsWith('image/')) {
                fileData = await compressImage(file);
            } else {
                fileData = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.readAsDataURL(file);
                });
            }
            return { name: file.name, type: file.type, size: file.size, data: fileData };
        });
        const attachments = await Promise.all(filePromises);
        const finalResults = { ...data.results, attachments };

        const targetStatus = statusOverride || data.status;

        router.post(
            route('lab.update-status', request.request_id),
            {
                ...data,
                status: targetStatus,
                results: finalResults,
            },
            {
                onSuccess: () => localStorage.removeItem(storageKey),
            },
        );
    };

    const handlePrint = () => window.open(route('lab.print', request.request_id), '_blank');

    const handleLabResultChange = (key, value) => {
        if (hasTemplate) {
            setData('results', {
                ...data.results,
                lab_results: { ...data.results.lab_results, [key]: value },
            });
        } else {
            setData('results', { ...data.results, lab_results: value });
        }
    };

    const handleFieldChange = (field, value) => setData('results', { ...data.results, [field]: value });

    const statItems = useMemo(
        () => [
            {
                label: 'Status',
                value: formatLabel(request.status),
                icon: 'flask',
                color: ['verified', 'completed'].includes(request.status) ? 'success' : 'info',
            },
            {
                label: 'Priority',
                value: formatLabel(request.priority || 'normal'),
                icon: 'bolt',
                color: request.priority === 'urgent' ? 'danger' : 'primary',
            },
            {
                label: 'Requested',
                value: formatDateOnly(request.request_date || request.created_at),
                icon: 'calendar-day',
                color: 'pink',
                sub: request.created_at ? formatDateTime(request.created_at) : undefined,
            },
            {
                label: 'Category',
                value: request.test_type?.category || 'Laboratory',
                icon: 'vials',
                color: 'teal',
            },
        ],
        [request],
    );

    const parameterStats = useMemo(
        () => [
            {
                label: 'Ref. range',
                value: request.test_type?.normal_range || '—',
                icon: 'ruler-horizontal',
                color: 'info',
            },
            {
                label: 'Units',
                value: request.test_type?.units || '—',
                icon: 'balance-scale',
                color: 'secondary',
            },
            {
                label: 'Parameters',
                value: hasTemplate ? request.test_type.template.length : '1',
                icon: 'list-ol',
                color: 'teal',
            },
        ],
        [request, hasTemplate],
    );

    const toolbarActions = [
        ['admin', 'lab_technician', 'nurse'].includes(auth.user.role) &&
            ['pending', 'processing'].includes(request.status) && {
                label: 'Register sample',
                icon: 'vial',
                href: route('lab.samples.register', { lab_request_id: request.request_id }),
                color: 'success',
            },
        ['verified', 'completed'].includes(request.status) && {
            label: 'Print report',
            icon: 'print',
            onClick: handlePrint,
        },
        !processing &&
            isDoctorOrAdmin &&
            request.status === 'pending_verification' && {
                label: 'Verify & release results',
                icon: 'check-double',
                onClick: (e) => submit(e, 'verified'),
                color: 'success',
            },
        !processing &&
            isLabTech &&
            !['verified', 'completed', 'pending_verification'].includes(request.status) && {
                label: 'Release results',
                icon: 'paper-plane',
                onClick: (e) => submit(e, 'pending_verification'),
                color: 'warning',
            },
        {
            label: 'Back to registry',
            icon: 'arrow-left',
            href: route('lab.index'),
            color: 'gray',
        },
    ].filter(Boolean);

    return (
        <AuthenticatedLayout
            toolbarActions={toolbarActions}
            headerTitle={`Lab request — ${requestRef}`}
            breadcrumbs={[
                { label: 'Laboratory', url: route('lab.index') },
                { label: 'Requests', url: route('lab.index') },
                { label: requestRef, active: true },
            ]}
        >
            <Head title={`Lab Request ${requestRef}`} />

            <div className="pb-12">
                <StatCardGrid items={statItems} cols={4} />

                <div className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-4">
                        <DashboardPanel
                            title="Patient"
                            icon="user-injured"
                            headerVariant="gradient"
                            className="mb-6"
                            bodyClassName="p-4"
                        >
                            {patientUser ? (
                                <>
                                    <div className="text-center mb-6">
                                        <UserAvatar user={patientUser} size="xl" className="mb-4 shadow-sm" />
                                        <h5 className="font-semibold text-ink mb-1">
                                            {patientUser.first_name} {patientUser.last_name}
                                        </h5>
                                        <PatientIdLabel
                                            id={request.patient_id}
                                            variant="pat-id"
                                            className="text-xs font-semibold text-muted mb-4 block"
                                        />
                                        <div className="flex flex-wrap justify-center gap-2">
                                            {(request.patient?.gender || patientUser.gender) && (
                                                <Tag tone="brand">{request.patient?.gender || patientUser.gender}</Tag>
                                            )}
                                            {request.patient?.blood_group && (
                                                <Tag tone="danger">{request.patient.blood_group}</Tag>
                                            )}
                                            {request.patient?.age != null && (
                                                <Tag tone="info">{request.patient.age} years</Tag>
                                            )}
                                        </div>
                                    </div>

                                    <MetaGrid
                                        className="mb-6"
                                        items={[
                                            ['Phone', patientUser.phone || '—'],
                                            ['Email', patientUser.email || '—'],
                                        ]}
                                    />

                                    <Link
                                        href={route('patients.show', request.patient_id)}
                                        className={cx(BUTTON_SM, 'w-full justify-center')}
                                    >
                                        View patient record
                                    </Link>
                                </>
                            ) : (
                                <p className="text-muted mb-0">Patient record unavailable.</p>
                            )}
                        </DashboardPanel>

                        <DashboardPanel
                            title="Request workflow"
                            icon="clipboard-list"
                            headerVariant="section"
                            className="mb-6"
                            bodyClassName="p-4"
                        >
                            <div className="flex flex-wrap items-center gap-2 mb-6">
                                <RefBadge variant="info">{requestRef}</RefBadge>
                                <StatusBadge status={request.status} />
                                <PriorityBadge priority={request.priority || 'normal'} />
                            </div>

                            <MetaGrid
                                items={[
                                    ['Ordering physician', `Dr. ${request.doctor?.user?.last_name || 'Staff'}`],
                                    ['Requested by', userName(request.requestedBy)],
                                    ['Assigned to', userName(request.assignedToUser)],
                                    ['Request date', formatDateOnly(request.request_date || request.created_at)],
                                    request.completed_at && ['Completed', formatDateTime(request.completed_at)],
                                    request.verified_at && [
                                        'Verified',
                                        <>
                                            {formatDateTime(request.verified_at)}
                                            {request.verifiedByUser && (
                                                <span className="mt-1 block text-xs font-normal text-muted">
                                                    by Dr.{' '}
                                                    {request.verifiedByUser.last_name ||
                                                        userName(request.verifiedByUser)}
                                                </span>
                                            )}
                                        </>,
                                    ],
                                ]}
                            />

                            {request.notes && (
                                <Note title="Clinical notes" className="mt-6">
                                    {request.notes}
                                </Note>
                            )}
                        </DashboardPanel>

                        {(request.consultation_id || request.appointment_id) && (
                            <DashboardPanel
                                title="Related records"
                                icon="link"
                                headerVariant="section"
                                className="mb-6"
                                bodyClassName="p-4"
                            >
                                <div className="grid gap-2">
                                    {request.appointment_id && (
                                        <Link
                                            href={route('appointments.show', request.appointment_id)}
                                            className={BUTTON_SM}
                                        >
                                            <Icon name="calendar-check" className="mr-2" />
                                            Appointment APT-{request.appointment_id}
                                        </Link>
                                    )}
                                    {request.consultation_id && (
                                        <Link
                                            href={route('consultations.show', request.consultation_id)}
                                            className={BUTTON_SM}
                                        >
                                            <Icon name="stethoscope" className="mr-2" />
                                            Consultation CON-{request.consultation_id}
                                        </Link>
                                    )}
                                </div>
                            </DashboardPanel>
                        )}
                    </div>

                    <div className="col-span-12 lg:col-span-8">
                        <DashboardPanel
                            title="Investigation parameters"
                            icon="vials"
                            headerVariant="gradient"
                            className="mb-6"
                            bodyClassName="p-4"
                            actions={request.test_type?.category && <Tag tone="info">{request.test_type.category}</Tag>}
                        >
                            <div className="mb-6">
                                <h3 className="font-semibold text-ink mb-2">
                                    {request.test_type?.test_name || 'Laboratory test'}
                                </h3>
                                <p className="text-muted text-sm font-medium mb-0">
                                    {request.test_type?.description || 'Standard diagnostic investigation protocol.'}
                                </p>
                            </div>
                            <StatCardGrid items={parameterStats} cols={3} className="mb-0" />
                        </DashboardPanel>

                        <DashboardPanel
                            title="Investigation findings"
                            icon="microscope"
                            headerVariant="pink"
                            bodyClassName="p-4"
                        >
                            {['verified', 'completed', 'pending_verification'].includes(request.status) ? (
                                <div>
                                    <div className="mb-8 text-center">
                                        {request.status === 'pending_verification' ? (
                                            <>
                                                <div className="mb-4 inline-flex size-20 items-center justify-center rounded-full border border-amber-100 bg-amber-50 text-amber-700">
                                                    <Icon name="history" className="text-2xl" />
                                                </div>
                                                <h4 className="font-semibold text-amber-700">Awaiting verification</h4>
                                                <p className="text-xs font-semibold text-muted">
                                                    Results compiled, awaiting physician verification
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <div className="mb-4 inline-flex size-20 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700">
                                                    <Icon name="check-double" className="text-2xl" />
                                                </div>
                                                <h4 className="font-semibold text-emerald-700">Results certified</h4>
                                                <p className="text-xs font-semibold text-muted">
                                                    Analysis verified by{' '}
                                                    {request.verified_by
                                                        ? `Dr. ${request.verifiedByUser?.last_name || 'attending physician'}`
                                                        : 'laboratory department'}
                                                </p>
                                            </>
                                        )}
                                    </div>

                                    <div className="space-y-6">
                                        <div>
                                            <h6 className="mb-4 border-b border-tone-100 pb-2 text-xs font-semibold text-muted">
                                                Quantitative analysis
                                            </h6>
                                            {hasTemplate ? (
                                                <div className="overflow-x-auto rounded-2xl border border-tone-100 overflow-hidden shadow-sm">
                                                    <table className="w-full text-sm align-middle mb-0">
                                                        <thead className="bg-tint">
                                                            <tr>
                                                                <th className="px-6 py-4 text-xs font-semibold text-muted border-0">
                                                                    Parameter
                                                                </th>
                                                                <th className="px-6 py-4 text-xs font-semibold text-muted border-0">
                                                                    Result
                                                                </th>
                                                                <th className="px-6 py-4 text-xs font-semibold text-muted border-0 text-center">
                                                                    Ref. range
                                                                </th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="border-0">
                                                            {request.test_type.template.map((item, idx) => (
                                                                <tr key={idx} className="border-b border-tone-100">
                                                                    <td className="px-6 py-4 font-semibold text-ink">
                                                                        {item.label}
                                                                    </td>
                                                                    <td className="px-6 py-4 font-semibold text-accent">
                                                                        {data.results.lab_results[item.label] || '—'}
                                                                        <small className="text-muted font-normal ml-1">
                                                                            {item.unit}
                                                                        </small>
                                                                    </td>
                                                                    <td className="px-6 py-4 text-center text-sm text-muted font-mono">
                                                                        {item.normalRange || '—'}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            ) : (
                                                <div className="rounded-2xl border border-tone-100 bg-tint p-6 font-semibold text-ink">
                                                    {data.results.lab_results || 'No quantitative results recorded.'}
                                                </div>
                                            )}
                                        </div>

                                        <div className="tibu-row gap-6">
                                            <div className="col-span-12 md:col-span-6">
                                                <h6 className="mb-4 border-b border-tone-100 pb-2 text-xs font-semibold text-muted">
                                                    Observations
                                                </h6>
                                                <div className="rounded-2xl border border-tone-100 bg-tint p-6 font-medium text-body italic">
                                                    {data.results.observations || 'No specific observations recorded.'}
                                                </div>
                                            </div>
                                            <div className="col-span-12 md:col-span-6">
                                                <h6 className="mb-4 border-b border-tone-100 pb-2 text-xs font-semibold text-muted">
                                                    Clinical conclusion
                                                </h6>
                                                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-6 font-semibold text-emerald-800">
                                                    {data.results.conclusions || 'No final conclusion recorded.'}
                                                </div>
                                            </div>
                                        </div>

                                        {data.results.attachments?.length > 0 && (
                                            <div>
                                                <h6 className="mb-4 border-b border-tone-100 pb-2 text-xs font-semibold text-muted">
                                                    Supporting evidence
                                                </h6>
                                                <div className="tibu-row gap-4">
                                                    {data.results.attachments.map((file, idx) => (
                                                        <div key={idx} className="col-span-12 md:col-span-4">
                                                            <button
                                                                type="button"
                                                                className="h-full w-full cursor-pointer overflow-hidden rounded-xl bg-tint text-left shadow-sm"
                                                                onClick={() => setViewingAttachment(file)}
                                                            >
                                                                <div className="relative h-40">
                                                                    {file.type?.startsWith('image/') ? (
                                                                        <img
                                                                            src={file.data}
                                                                            alt={file.name}
                                                                            className="h-full w-full object-cover"
                                                                        />
                                                                    ) : (
                                                                        <div className="w-full h-full flex items-center justify-center bg-tone-100">
                                                                            <Icon
                                                                                name={
                                                                                    file.type?.includes('pdf')
                                                                                        ? 'file-pdf'
                                                                                        : 'file-medical'
                                                                                }
                                                                                className={`text-[4em] ${file.type?.includes('pdf') ? 'text-red-700' : 'text-accent'}`}
                                                                            />
                                                                        </div>
                                                                    )}
                                                                    <div className="absolute bottom-0 left-0 w-full p-4 truncate bg-ink/70 text-xs font-semibold text-white backdrop-blur">
                                                                        {file.name}
                                                                    </div>
                                                                </div>
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="text-center mt-8">
                                        <button type="button" onClick={handlePrint} className={BUTTON_ACCENT}>
                                            <Icon name="print" className="mr-2" />
                                            Generate official report
                                        </button>
                                    </div>
                                </div>
                            ) : isEditable ? (
                                <form onSubmit={submit}>
                                    <div className="space-y-6">
                                        <div>
                                            <h6 className="text-xs font-semibold text-accent mb-6 flex items-center gap-3">
                                                <span className="h-8 w-8 bg-accent text-white rounded-lg flex items-center justify-center font-semibold">
                                                    1
                                                </span>
                                                Data entry
                                            </h6>

                                            {hasTemplate ? (
                                                <div className="tibu-row gap-6">
                                                    {request.test_type.template.map((item, idx) => (
                                                        <div className="col-span-12 md:col-span-6" key={idx}>
                                                            <label className="mb-1.5 block text-sm font-medium text-ink">
                                                                {item.label}
                                                                <span className="text-muted font-semibold ml-2 italic">
                                                                    ({item.normalRange || 'REF'}: {item.unit || 'U'})
                                                                </span>
                                                            </label>
                                                            <div className="flex">
                                                                <TextInput
                                                                    className={item.unit ? 'rounded-r-none' : ''}
                                                                    type="text"
                                                                    value={data.results.lab_results[item.label] || ''}
                                                                    onChange={(e) =>
                                                                        handleLabResultChange(
                                                                            item.label,
                                                                            e.target.value,
                                                                        )
                                                                    }
                                                                    placeholder="Enter value"
                                                                />
                                                                {item.unit && (
                                                                    <span className="flex items-center rounded-r-lg border border-l-0 border-tone-200 bg-tint px-3 text-muted">
                                                                        {item.unit}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <TextArea
                                                    rows={3}
                                                    value={data.results.lab_results}
                                                    onChange={(e) => handleLabResultChange(null, e.target.value)}
                                                    placeholder="Enter quantitative data or detailed results..."
                                                />
                                            )}
                                        </div>

                                        <div className="tibu-row gap-6">
                                            <div className="col-span-12 md:col-span-6">
                                                <h6 className="text-xs font-semibold text-accent mb-6 flex items-center gap-3">
                                                    <span className="h-8 w-8 bg-accent text-white rounded-lg flex items-center justify-center font-semibold">
                                                        2
                                                    </span>
                                                    Observations
                                                </h6>
                                                <TextArea
                                                    rows={4}
                                                    value={data.results.observations}
                                                    onChange={(e) => handleFieldChange('observations', e.target.value)}
                                                    placeholder="Record clinical observations..."
                                                />
                                            </div>
                                            <div className="col-span-12 md:col-span-6">
                                                <h6 className="text-xs font-semibold text-accent mb-6 flex items-center gap-3">
                                                    <span className="h-8 w-8 bg-accent text-white rounded-lg flex items-center justify-center font-semibold">
                                                        3
                                                    </span>
                                                    Conclusion
                                                </h6>
                                                <TextArea
                                                    className="bg-emerald-50 text-emerald-800"
                                                    rows={4}
                                                    value={data.results.conclusions}
                                                    onChange={(e) => handleFieldChange('conclusions', e.target.value)}
                                                    placeholder="Enter professional conclusion..."
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <h6 className="text-xs font-semibold text-accent mb-6 flex items-center gap-3">
                                                <span className="h-8 w-8 bg-accent text-white rounded-lg flex items-center justify-center font-semibold">
                                                    4
                                                </span>
                                                Evidence upload
                                            </h6>
                                            <div className="border-2 border-dashed border-tone-200 rounded-2xl p-6 bg-tint">
                                                <FilePond
                                                    files={files}
                                                    onupdatefiles={setFiles}
                                                    allowMultiple
                                                    maxFiles={5}
                                                    name="files"
                                                    labelIdle='Drag & Drop images or <span class="filepond--label-action">Browse</span>'
                                                    imagePreviewHeight={170}
                                                />
                                            </div>
                                        </div>

                                        <div className="mt-6 grid">
                                            <button type="submit" disabled={processing} className={BUTTON_ACCENT}>
                                                {processing ? (
                                                    <Icon name="spinner" className="animate-spin mr-2" />
                                                ) : (
                                                    <Icon name="check-circle" className="mr-2" />
                                                )}
                                                Release results
                                            </button>
                                        </div>
                                    </div>
                                </form>
                            ) : (
                                <div className="py-16 text-center">
                                    <div className="mb-6 inline-flex rounded-full border border-tone-100 bg-tint p-12">
                                        <Icon name="microscope" className="text-muted text-[4em]" />
                                    </div>
                                    <h5 className="font-semibold text-body">Investigation in progress</h5>
                                    <p className="mx-auto max-w-sm px-12 text-xs font-semibold text-muted">
                                        Results are currently being processed by the laboratory team.
                                    </p>
                                </div>
                            )}
                        </DashboardPanel>
                    </div>
                </div>
            </div>

            {viewingAttachment && (
                <div className="fixed inset-0 z-[2000] flex flex-col bg-black/95 backdrop-blur-sm">
                    <div className="flex items-center justify-between p-6 text-white">
                        <h4 className="mb-0 font-semibold">{viewingAttachment.name}</h4>
                        <div className="flex gap-3">
                            <a href={viewingAttachment.data} download={viewingAttachment.name} className={BUTTON_SM}>
                                <Icon name="download" className="mr-2" />
                                Download
                            </a>
                            <button
                                onClick={() => setViewingAttachment(null)}
                                type="button"
                                aria-label="Close preview"
                                className={BUTTON}
                            >
                                <Icon name="times" className="text-lg" />
                            </button>
                        </div>
                    </div>
                    <div className="grow flex items-center justify-center p-6 overflow-auto">
                        {viewingAttachment.type?.startsWith('image/') ? (
                            <img
                                src={viewingAttachment.data}
                                alt={viewingAttachment.name}
                                className="max-h-full max-w-full rounded-2xl shadow-2xl"
                            />
                        ) : viewingAttachment.type?.includes('pdf') ? (
                            <iframe
                                src={viewingAttachment.data}
                                className="h-full w-full rounded-2xl bg-surface shadow-2xl"
                                title={viewingAttachment.name}
                            />
                        ) : (
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center text-white">
                                <Icon name="file-medical" className="text-[5em] mb-6" />
                                <h4 className="font-semibold">Preview unavailable</h4>
                                <a
                                    href={viewingAttachment.data}
                                    download={viewingAttachment.name}
                                    className={cx(BUTTON_ACCENT, 'mt-6')}
                                >
                                    Download to view
                                </a>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
