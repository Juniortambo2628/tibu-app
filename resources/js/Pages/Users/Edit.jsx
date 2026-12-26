import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import UserForm from './Partials/UserForm';

export default function Edit(props) {
    return <UserForm {...props} />;
}

Edit.layout = AuthenticatedLayout.persistent;
