import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrescriptionForm from './Partials/PrescriptionForm';

export default function Edit(props) {
    return <PrescriptionForm {...props} />;
}

Edit.layout = AuthenticatedLayout.persistent;
