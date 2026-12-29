import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';
import TextArea from '@/Ui/TextArea';

export default function Form({ blog = null }) {
    const isEditing = !!blog;

    const { data, setData, post, processing, errors } = useForm({
        title: blog?.title || '',
        excerpt: blog?.excerpt || '',
        content: blog?.content || '',
        tags: blog?.tags || [],
        image: null,
        _method: isEditing ? 'POST' : 'POST', // Use POST for both, handled by route name
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEditing) {
            // Laravel requires POST with _method spoofing for file uploads on PUT/PATCH,
            // but we named the route blog.update with POST in web.php for simplicity
            post(route('blog.update', blog.id));
        } else {
            post(route('blog.store'));
        }
    };

    return (
        <AuthenticatedLayout
            headerTitle={isEditing ? 'Edit article' : 'Write an article'}
            breadcrumbs={[
                { label: 'Blog', url: route('blog.manage') },
                { label: isEditing ? 'Edit' : 'Create', active: true },
            ]}
        >
            <Head title={isEditing ? 'Edit post' : 'New post'} />

            <div className="rounded-2xl bg-surface p-6 sm:p-8 border border-tone-100">
                <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <FormField
                        label="Post title"
                        htmlFor="title"
                        required
                        className="md:col-span-2"
                        error={errors.title}
                    >
                        <TextInput
                            id="title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            required
                            isFocused
                            placeholder="Enter a compelling title…"
                        />
                    </FormField>

                    <FormField
                        label="Short excerpt"
                        htmlFor="excerpt"
                        className="md:col-span-2"
                        hint="Optional. A brief summary for the listing page."
                        error={errors.excerpt}
                    >
                        <TextArea
                            id="excerpt"
                            rows={2}
                            value={data.excerpt}
                            onChange={(e) => setData('excerpt', e.target.value)}
                        />
                    </FormField>

                    <FormField
                        label="Article content"
                        htmlFor="content"
                        required
                        className="md:col-span-2"
                        error={errors.content}
                    >
                        <TextArea
                            id="content"
                            rows={10}
                            value={data.content}
                            onChange={(e) => setData('content', e.target.value)}
                            required
                            placeholder="Write your health insights here…"
                        />
                    </FormField>

                    <FormField label="Featured image" htmlFor="image" className="" error={errors.image}>
                        <TextInput id="image" type="file" onChange={(e) => setData('image', e.target.files[0])} />
                        {blog?.image_path && (
                            <div className="mt-2 rounded-xl border border-tone-100 bg-tint p-2">
                                <span className="mb-1 block text-xs text-muted">Current image</span>
                                <img
                                    src={resolvePublicImageUrl(blog.image_path)}
                                    alt="Current featured image"
                                    className="max-h-25 rounded-lg shadow-sm"
                                />
                            </div>
                        )}
                    </FormField>

                    <div className="md:col-span-2">
                        <FormActions
                            divided
                            submitLabel={isEditing ? 'Save changes' : 'Publish article'}
                            processing={processing}
                            cancelHref={route('blog.manage')}
                        />
                    </div>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}

Form.layout = AuthenticatedLayout.persistent;
