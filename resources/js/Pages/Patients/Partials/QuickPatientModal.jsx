import { useState } from 'react';
import axios from 'axios';
import FieldGroup from '@/Ui/FieldGroup';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import Notice from '@/Ui/Notice';
import TextInput from '@/Ui/TextInput';
import { formatPatientSelectLabel } from '@/Ui/PatientTableCell';
import { NATIONAL_ID_TYPES } from '@/Utils/nationalId';
import { BLOOD_GROUPS } from './PatientForm';

export default function QuickPatientModal({ show, onClose, onSuccess }) {
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        phone: '',
        gender: '',
        date_of_birth: '',
        national_id_type: 'national_id',
        national_id: '',
        email: '',
        emergency_name: '',
        emergency_contact: '',
        blood_group: '',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        try {
            const response = await axios.post(route('patients.quick-store'), formData);
            if (response.data.success) {
                onSuccess({
                    value: response.data.patient_id,
                    label:
                        response.data.select_label ||
                        formatPatientSelectLabel(response.data.full_name, response.data.patient_id),
                    gender: response.data.gender,
                });
                onClose();
            }
        } catch (err) {
            if (err.response && err.response.data.errors) {
                setErrors(err.response.data.errors);
            } else {
                setErrors({ form: ['The patient could not be registered. Try again.'] });
            }
        } finally {
            setLoading(false);
        }
    };

    const set = (key) => (e) => setFormData({ ...formData, [key]: e.target.value });
    const err = (key) => errors[key]?.[0];
    const field = (key, label, input, props = {}) => (
        <FormField label={label} htmlFor={`qp_${key}`} error={err(key)} className="" {...props}>
            {input}
        </FormField>
    );

    return (
        <Modal show={show} onClose={onClose} maxWidth="2xl">
            <form onSubmit={handleSubmit}>
                <ModalHeader
                    title="Register a walk-in patient"
                    subtitle="The essentials now; the full record can be completed later."
                    icon="user-plus"
                    onClose={onClose}
                />
                <ModalBody>
                    {errors.form && (
                        <Notice tone="danger" className="mb-4">
                            {errors.form[0]}
                        </Notice>
                    )}
                    <div className="grid gap-4 md:grid-cols-2">
                        {field(
                            'first_name',
                            'First name',
                            <TextInput
                                id="qp_first_name"
                                required
                                placeholder="e.g. Jane"
                                value={formData.first_name}
                                onChange={set('first_name')}
                            />,
                            { required: true },
                        )}
                        {field(
                            'last_name',
                            'Last name',
                            <TextInput
                                id="qp_last_name"
                                required
                                placeholder="e.g. Doe"
                                value={formData.last_name}
                                onChange={set('last_name')}
                            />,
                            { required: true },
                        )}
                        {field(
                            'phone',
                            'Phone number',
                            <TextInput
                                id="qp_phone"
                                type="tel"
                                required
                                placeholder="+254…"
                                value={formData.phone}
                                onChange={set('phone')}
                            />,
                            { required: true },
                        )}
                        {field(
                            'gender',
                            'Gender',
                            <FormSelect
                                id="qp_gender"
                                required
                                value={formData.gender}
                                onChange={set('gender')}
                                placeholder="Choose"
                                options={[
                                    { value: 'male', label: 'Male' },
                                    { value: 'female', label: 'Female' },
                                    { value: 'other', label: 'Other' },
                                ]}
                            />,
                            { required: true },
                        )}
                        {field(
                            'date_of_birth',
                            'Date of birth',
                            <TextInput
                                id="qp_date_of_birth"
                                type="date"
                                required
                                value={formData.date_of_birth}
                                onChange={set('date_of_birth')}
                            />,
                            { required: true },
                        )}
                        {field(
                            'blood_group',
                            'Blood group',
                            <FormSelect
                                id="qp_blood_group"
                                value={formData.blood_group}
                                onChange={set('blood_group')}
                                placeholder="Unknown"
                                options={BLOOD_GROUPS.map((g) => ({ value: g, label: g }))}
                            />,
                        )}
                        {field(
                            'national_id_type',
                            'ID type',
                            <FormSelect
                                id="qp_national_id_type"
                                value={formData.national_id_type}
                                onChange={set('national_id_type')}
                                placeholder={null}
                                options={NATIONAL_ID_TYPES}
                            />,
                        )}
                        {field(
                            'national_id',
                            'ID number',
                            <TextInput
                                id="qp_national_id"
                                autoComplete="off"
                                value={formData.national_id}
                                onChange={set('national_id')}
                            />,
                            { hint: 'Lets this patient share records from other Tibu facilities, with their consent.' },
                        )}
                    </div>

                    <FieldGroup
                        title="Emergency contact"
                        description="Who to call if something happens."
                        className="mt-4"
                    >
                        <div className="grid gap-4 md:grid-cols-2">
                            {field(
                                'emergency_name',
                                'Name',
                                <TextInput
                                    id="qp_emergency_name"
                                    value={formData.emergency_name}
                                    onChange={set('emergency_name')}
                                />,
                            )}
                            {field(
                                'emergency_contact',
                                'Phone',
                                <TextInput
                                    id="qp_emergency_contact"
                                    type="tel"
                                    value={formData.emergency_contact}
                                    onChange={set('emergency_contact')}
                                />,
                            )}
                        </div>
                    </FieldGroup>
                </ModalBody>
                <ModalFooter>
                    <FormActions
                        submitLabel="Register and select"
                        submitIcon="check"
                        processing={loading}
                        onCancel={onClose}
                    />
                </ModalFooter>
            </form>
        </Modal>
    );
}
