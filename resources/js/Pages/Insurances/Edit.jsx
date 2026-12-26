import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InsuranceForm from './Partials/InsuranceForm';

export default function Edit({ insurance }) {
    return <InsuranceForm insurance={insurance} />;
}

Edit.layout = AuthenticatedLayout.persistent;
