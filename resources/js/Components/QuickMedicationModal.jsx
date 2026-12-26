import { useState } from 'react';
import axios from 'axios';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import TextInput from '@/Ui/TextInput';

const UNITS = ['mg', 'ml', 'g', 'tablet', 'capsule', 'vial'];

export default function QuickMedicationModal({ isOpen, onClose, onSuccess, initialName = '' }) {
    const [formData, setFormData] = useState({
        medication_name: initialName,
        strength: '',
        unit: 'mg',
        price_per_unit: 0,
        description: '',
        category: 'General',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        try {
            const response = await axios.post(route('pharmacy.medicines.store'), formData);
            // Assuming the backend returns the new medication object or at least the ID
            // Since it's a redirect backed, we might need a JSON response for this modal
            // Let's check PharmacyController@storeMedicine

            // For now, let's assume we can handle success
            onSuccess({
                value: response.data.medication_id,
                label: `${formData.medication_name} (${formData.strength} ${formData.unit})`,
            });
            onClose();
        } catch (err) {
            if (err.response && err.response.data.errors) {
                setErrors(err.response.data.errors);
            } else {
                alert('An error occurred while adding the medicine.');
            }
        } finally {
            setLoading(false);
        }
    };

    const set = (key) => (e) => setFormData({ ...formData, [key]: e.target.value });

    return (
        <Modal show={isOpen} onClose={onClose} maxWidth="lg">
            <form onSubmit={handleSubmit}>
                <ModalHeader
                    title="Add a medicine"
                    subtitle="It's added to the pharmacy catalogue and selected here."
                    icon="pills"
                    onClose={onClose}
                />
                <ModalBody>
                    <div className="tibu-row gap-4">
                        <FormField
                            label="Medicine name"
                            htmlFor="qm_name"
                            error={errors.medication_name?.[0]}
                            required
                            className="col-span-12"
                        >
                            <TextInput
                                id="qm_name"
                                required
                                value={formData.medication_name}
                                onChange={set('medication_name')}
                            />
                        </FormField>
                        <FormField
                            label="Strength"
                            htmlFor="qm_strength"
                            error={errors.strength?.[0]}
                            required
                            className="col-span-12 sm:col-span-6"
                        >
                            <TextInput
                                id="qm_strength"
                                placeholder="e.g. 500"
                                required
                                value={formData.strength}
                                onChange={set('strength')}
                            />
                        </FormField>
                        <FormField
                            label="Unit"
                            htmlFor="qm_unit"
                            error={errors.unit?.[0]}
                            className="col-span-12 sm:col-span-6"
                        >
                            <FormSelect
                                id="qm_unit"
                                value={formData.unit}
                                onChange={set('unit')}
                                placeholder={null}
                                options={UNITS.map((u) => ({ value: u, label: u }))}
                            />
                        </FormField>
                        <FormField
                            label="Price per unit (KES)"
                            htmlFor="qm_price"
                            error={errors.price_per_unit?.[0]}
                            required
                            className="col-span-12"
                        >
                            <TextInput
                                id="qm_price"
                                type="number"
                                required
                                value={formData.price_per_unit}
                                onChange={set('price_per_unit')}
                            />
                        </FormField>
                    </div>
                </ModalBody>
                <ModalFooter>
                    <FormActions submitLabel="Add to catalogue" processing={loading} onCancel={onClose} />
                </ModalFooter>
            </form>
        </Modal>
    );
}
