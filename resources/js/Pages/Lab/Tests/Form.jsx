import TaxableField from '@/Components/TaxableField';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import TextInput from '@/Ui/TextInput';
import InputLabel from '@/Ui/InputLabel';
import InputError from '@/Ui/InputError';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';

export default function Form({ test = null }) {
    const isEditing = !!test;

    const { data, setData, post, put, processing, errors } = useForm({
        test_name: test?.test_name || '',
        description: test?.description || '',
        category: test?.category || 'General',
        price: test?.price || 0,
        taxable: test?.taxable ?? false,
        normal_range: test?.normal_range || '',
        units: test?.units || '',
        is_active: test?.is_active ?? true,
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEditing) {
            put(route('lab-tests.update', test.test_type_id));
        } else {
            post(route('lab-tests.store'));
        }
    };

    return (
        <AuthenticatedLayout
            headerTitle={isEditing ? 'Update Test Protocol' : 'Create New Investigation'}
            breadcrumbs={[
                { label: 'Lab', url: route('lab.index') },
                { label: 'Test catalog', url: route('lab.tests') },
                { label: isEditing ? 'Edit' : 'New', active: true },
            ]}
        >
            <Head title={isEditing ? 'Edit Lab Test' : 'New Lab Test'} />

            <div className="py-0">
                <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden p-12 bg-surface">
                    <form onSubmit={handleSubmit} className="tibu-row gap-6">
                        <div className="col-span-12 md:col-span-8">
                            <InputLabel htmlFor="test_name" value="Test Name" />
                            <TextInput
                                id="test_name"
                                className="mt-1 block w-full"
                                value={data.test_name}
                                onChange={(e) => setData('test_name', e.target.value)}
                                required
                            />
                            <InputError message={errors.test_name} className="mt-2" />
                        </div>

                        <div className="col-span-12 md:col-span-4">
                            <InputLabel htmlFor="category" value="Category" />
                            <FormSelect
                                id="category"
                                className="mt-1 block w-full"
                                placeholder={null}
                                value={data.category}
                                onChange={(e) => setData('category', e.target.value)}
                                required
                            >
                                <option value="">Select Category</option>
                                {[
                                    'Hematology',
                                    'Chemistry',
                                    'Reproductive',
                                    'Serology',
                                    'Microbiology',
                                    'Pathology',
                                    'Parasitology',
                                    'Biochemistry',
                                    'Toxicology',
                                    'General',
                                ].map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </FormSelect>
                            <InputError message={errors.category} className="mt-2" />
                        </div>

                        <div className="col-span-12">
                            <InputLabel htmlFor="description" value="Description" />
                            <TextArea
                                id="description"
                                className="mt-1"
                                rows={3}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                            <InputError message={errors.description} className="mt-2" />
                        </div>

                        <div className="col-span-12 md:col-span-4">
                            <InputLabel htmlFor="price" value="Price (KES)" />
                            <TextInput
                                id="price"
                                type="number"
                                className="mt-1 block w-full"
                                value={data.price}
                                onChange={(e) => setData('price', e.target.value)}
                                required
                            />
                            <InputError message={errors.price} className="mt-2" />
                            <TaxableField
                                className="mt-4"
                                checked={data.taxable}
                                onChange={(taxable) => setData('taxable', taxable)}
                            />
                        </div>

                        <div className="col-span-12 md:col-span-4">
                            <InputLabel htmlFor="normal_range" value="Normal Range" />
                            <TextInput
                                id="normal_range"
                                className="mt-1 block w-full"
                                value={data.normal_range}
                                onChange={(e) => setData('normal_range', e.target.value)}
                            />
                            <InputError message={errors.normal_range} className="mt-2" />
                        </div>

                        <div className="col-span-12 md:col-span-4">
                            <InputLabel htmlFor="units" value="Units" />
                            <TextInput
                                id="units"
                                className="mt-1 block w-full"
                                value={data.units}
                                onChange={(e) => setData('units', e.target.value)}
                            />
                            <InputError message={errors.units} className="mt-2" />
                        </div>

                        <div className="col-span-12 flex justify-between items-center mt-12">
                            <Link href={route('lab.tests')} className={BUTTON}>
                                Cancel
                            </Link>
                            <button className={BUTTON_ACCENT} disabled={processing}>
                                {isEditing ? 'Save Changes' : 'Create Test Type'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Form.layout = AuthenticatedLayout.persistent;
