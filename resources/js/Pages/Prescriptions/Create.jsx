import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrescriptionForm from './Partials/PrescriptionForm';

export default function Create(props) {
    return <PrescriptionForm {...props} />;
}

Create.layout = AuthenticatedLayout.persistent;
