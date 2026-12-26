import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import RadiologyForm from './Partials/RadiologyForm';

export default function Edit(props) {
    return <RadiologyForm {...props} />;
}

Edit.layout = AuthenticatedLayout.persistent;
