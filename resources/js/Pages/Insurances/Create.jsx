import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InsuranceForm from './Partials/InsuranceForm';

export default function Create() {
    return <InsuranceForm />;
}

Create.layout = AuthenticatedLayout.persistent;
