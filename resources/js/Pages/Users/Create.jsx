import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import UserForm from './Partials/UserForm';

export default function Create(props) {
    return <UserForm {...props} />;
}

Create.layout = AuthenticatedLayout.persistent;
