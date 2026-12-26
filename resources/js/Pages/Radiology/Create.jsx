import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import RadiologyForm from './Partials/RadiologyForm';

export default function Create(props) {
    return <RadiologyForm {...props} />;
}

Create.layout = AuthenticatedLayout.persistent;
