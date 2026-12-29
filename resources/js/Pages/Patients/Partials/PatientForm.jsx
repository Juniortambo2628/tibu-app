import { SegmentedControl } from '@okjt/ui';
import FormSection from '@/Ui/FormSection';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import TextArea from '@/Ui/TextArea';
import TextInput from '@/Ui/TextInput';
import { NATIONAL_ID_TYPES, NATIONAL_ID_HINT } from '@/Utils/nationalId';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/** Initial form values: blank for a new patient, or taken from an existing one. */
export function patientFormData(patient = null) {
    return {
        first_name: patient?.user?.first_name || '',
        last_name: patient?.user?.last_name || '',
        email: patient?.user?.email || '',
        phone: patient?.user?.phone || '',
        // The API sends a full timestamp; a date input needs YYYY-MM-DD.
        date_of_birth: (patient?.date_of_birth || '').slice(0, 10),
        national_id_type: patient?.national_id_type || 'national_id',
        national_id: patient?.national_id || '',
        gender: patient?.gender || 'male',
        address: patient?.address || '',
        blood_group: patient?.blood_group || '',
        height: patient?.height ?? '',
        weight: patient?.weight ?? '',
        allergies: patient?.allergies || '',
        chronic_diseases: patient?.chronic_diseases || '',
        marital_status: patient?.marital_status || '',
        occupation: patient?.occupation || '',
        insurance_provider: patient?.insurance_provider || '',
        insurance_id: patient?.insurance_id || '',
        emergency_name: patient?.emergency_name || '',
        emergency_contact: patient?.emergency_contact || '',
    };
}

/** A section's fields: one column, two from md. */
const GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2';
const GRID_3 = 'grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3';
const GRID_4 = 'grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4';

const GENDERS = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
];

const MARITAL_STATUSES = ['single', 'married', 'divorced', 'widowed', 'other'].map((s) => ({
    value: s,
    label: s.charAt(0).toUpperCase() + s.slice(1),
}));

/**
 * The patient profile fields, shared by Register (Create) and Edit. The page
 * owns the useForm() state, the submit route and the action buttons.
 */
export default function PatientForm({ data, setData, errors, emailRequired = true }) {
    /** A text field's props: its id (for the label), value, change handler and invalid state. */
    const field = (key) => ({
        id: `patient-${key}`,
        value: data[key],
        onChange: (e) => setData(key, e.target.value),
        ...(errors[key] ? { className: 'is-invalid' } : {}),
    });
    /** The props of the FormField around it. */
    const label = (key, text, extra = {}) => ({
        label: text,
        htmlFor: `patient-${key}`,
        error: errors[key],
        className: '',
        ...extra,
    });

    return (
        <>
            <FormSection title="Personal details" icon="user-plus">
                <div className={GRID}>
                    <FormField {...label('first_name', 'First name', { required: true })}>
                        <TextInput {...field('first_name')} placeholder="e.g. Jane" autoComplete="off" required />
                    </FormField>
                    <FormField {...label('last_name', 'Last name', { required: true })}>
                        <TextInput {...field('last_name')} placeholder="e.g. Smith" autoComplete="off" required />
                    </FormField>
                </div>
                <div className={`${GRID_3} mt-4`}>
                    <FormField {...label('date_of_birth', 'Date of birth', { required: true })}>
                        <TextInput {...field('date_of_birth')} type="date" required />
                    </FormField>
                    <FormField label="Gender" required error={errors.gender} className="">
                        <SegmentedControl
                            aria-label="Gender"
                            className="w-full"
                            value={data.gender}
                            onChange={(value) => setData('gender', value)}
                            options={GENDERS}
                        />
                    </FormField>
                    <FormField {...label('blood_group', 'Blood group')}>
                        <FormSelect
                            {...field('blood_group')}
                            placeholder="Unknown"
                            options={BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }))}
                        />
                    </FormField>
                    <FormField {...label('national_id_type', 'ID type')}>
                        <FormSelect {...field('national_id_type')} placeholder={null} options={NATIONAL_ID_TYPES} />
                    </FormField>
                    <FormField {...label('national_id', 'ID number', { hint: NATIONAL_ID_HINT })}>
                        <TextInput {...field('national_id')} autoComplete="off" />
                    </FormField>
                </div>
            </FormSection>

            <FormSection title="Contact" icon="address-book">
                <div className={GRID}>
                    <FormField {...label('email', 'Email', { required: emailRequired })}>
                        <TextInput
                            {...field('email')}
                            type="email"
                            placeholder="patient@example.com"
                            required={emailRequired}
                        />
                    </FormField>
                    <FormField {...label('phone', 'Phone', { required: true })}>
                        <TextInput {...field('phone')} type="tel" placeholder="+254 700 000 000" required />
                    </FormField>
                    <FormField {...label('address', 'Address', { className: 'md:col-span-2' })}>
                        <TextArea {...field('address')} placeholder="Where the patient lives" />
                    </FormField>
                </div>
            </FormSection>

            <FormSection title="Next of kin" description="Who to call in an emergency." icon="user-shield">
                <div className={GRID}>
                    <FormField {...label('emergency_name', 'Name')}>
                        <TextInput {...field('emergency_name')} />
                    </FormField>
                    <FormField {...label('emergency_contact', 'Phone')}>
                        <TextInput {...field('emergency_contact')} type="tel" />
                    </FormField>
                </div>
            </FormSection>

            <FormSection title="Clinical profile and insurance" icon="notes-medical">
                <div className={GRID_4}>
                    <FormField {...label('height', 'Height (cm)')}>
                        <TextInput {...field('height')} type="number" step="0.1" />
                    </FormField>
                    <FormField {...label('weight', 'Weight (kg)')}>
                        <TextInput {...field('weight')} type="number" step="0.1" />
                    </FormField>
                    <FormField {...label('marital_status', 'Marital status')}>
                        <FormSelect
                            {...field('marital_status')}
                            placeholder="Not specified"
                            options={MARITAL_STATUSES}
                        />
                    </FormField>
                    <FormField {...label('occupation', 'Occupation')}>
                        <TextInput {...field('occupation')} />
                    </FormField>
                </div>
                <div className={`${GRID} mt-4`}>
                    <FormField {...label('allergies', 'Known allergies')}>
                        <TextArea {...field('allergies')} rows={2} />
                    </FormField>
                    <FormField {...label('chronic_diseases', 'Chronic conditions')}>
                        <TextArea {...field('chronic_diseases')} rows={2} />
                    </FormField>
                    <FormField {...label('insurance_provider', 'Insurance provider')}>
                        <TextInput {...field('insurance_provider')} />
                    </FormField>
                    <FormField {...label('insurance_id', 'Insurance member ID')}>
                        <TextInput {...field('insurance_id')} />
                    </FormField>
                </div>
            </FormSection>
        </>
    );
}
