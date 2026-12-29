import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Container, ImageCard, SectionHeading } from '@okjt/site';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import FacilitySite from '@/Site/FacilitySite';
import { Field, InlineNotice, PillButton } from '@/Site/ui';
import { formatDateOnly } from '@/Utils/dateUtils';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';

const SORTS = [
    ['latest', 'Newest first'],
    ['oldest', 'Oldest first'],
    ['alphabetical', 'A to Z'],
];

/** Stock photos for articles without a picture of their own. */
const ARTICLE_PHOTOS = ['care', 'doctor', 'office', 'team'];

const chip = (active) =>
    `rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
        active ? 'border-ink bg-fill text-on-ink' : 'border-line-strong bg-surface text-body hover:border-accent'
    }`;

/** A facility's health journal: every published article, with search, tags and sorting. */
export default function Index({ blogs = { data: [] }, filters = {}, allTags = [] }) {
    const [search, setSearch] = useState(filters.search || '');
    const tag = filters.tag || '';
    const sort = filters.sort || 'latest';
    const filtered = Boolean(filters.search || tag || sort !== 'latest');

    const visit = (changes) =>
        router.get(
            route('blogs.public.index'),
            { search, tag, sort, ...changes },
            { preserveState: true, preserveScroll: true, replace: true },
        );

    const clear = () => {
        setSearch('');
        router.get(route('blogs.public.index'));
    };

    const articles = blogs.data ?? [];

    return (
        <Container className="pb-20 pt-10 sm:pt-16">
            <SectionHeading
                as="h1"
                align="left"
                eyebrow="Health journal"
                title="Health and wellness"
                text="Health tips, insights and updates from our team."
            />

            <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
                <form
                    role="search"
                    onSubmit={(e) => {
                        e.preventDefault();
                        visit({});
                    }}
                    className="flex items-end gap-2 lg:col-span-6"
                >
                    <Field
                        id="search"
                        type="search"
                        label="Search articles"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="A word or topic"
                        className="flex-1"
                    />
                    <PillButton type="submit" aria-label="Search" className="!px-4">
                        <Search className="h-5 w-5" aria-hidden="true" />
                    </PillButton>
                </form>
                <Field
                    id="sort"
                    as="select"
                    label="Sort"
                    value={sort}
                    onChange={(e) => visit({ sort: e.target.value })}
                    options={SORTS}
                    className="lg:col-span-3"
                />
                {filtered && (
                    <button
                        type="button"
                        onClick={clear}
                        className="justify-self-start py-3 text-sm font-semibold text-accent hover:underline lg:col-span-3"
                    >
                        Clear search and filters
                    </button>
                )}
            </div>

            {allTags.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2" aria-label="Topics">
                    <button
                        type="button"
                        onClick={() => visit({ tag: '' })}
                        className={chip(tag === '')}
                        aria-pressed={tag === ''}
                    >
                        All topics
                    </button>
                    {allTags.map((t) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => visit({ tag: tag === t ? '' : t })}
                            className={chip(tag === t)}
                            aria-pressed={tag === t}
                        >
                            {t}
                        </button>
                    ))}
                </div>
            )}

            {articles.length ? (
                <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {articles.map((blog, i) => (
                        <ImageCard
                            key={blog.id}
                            to={`/blogs/${blog.slug}`}
                            image={
                                blog.image_path
                                    ? resolvePublicImageUrl(blog.image_path)
                                    : ARTICLE_PHOTOS[i % ARTICLE_PHOTOS.length]
                            }
                            tags={blog.tags?.length ? [blog.tags[0]] : []}
                            title={blog.title}
                            text={
                                <>
                                    <span className="block">
                                        {blog.excerpt || `${blog.content.substring(0, 120)}…`}
                                    </span>
                                    <span className="mt-2 block text-white/60">
                                        {[
                                            [blog.author?.first_name, blog.author?.last_name].filter(Boolean).join(' '),
                                            formatDateOnly(blog.published_at || blog.created_at),
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </>
                            }
                            titleClass="text-xl sm:text-2xl"
                            className="min-h-[24rem]"
                        />
                    ))}
                </div>
            ) : (
                <div className="mt-10">
                    <InlineNotice>
                        {filtered
                            ? 'No articles match your search. Try other words, or clear the filters.'
                            : 'No articles yet. Check back soon.'}
                    </InlineNotice>
                </div>
            )}

            {(blogs.prev_page_url || blogs.next_page_url) && (
                <nav aria-label="Pages" className="mt-10 flex items-center justify-between gap-4 text-sm">
                    {blogs.prev_page_url ? (
                        <Link
                            href={blogs.prev_page_url}
                            className="inline-flex items-center gap-2 font-semibold text-ink hover:text-accent"
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Newer
                        </Link>
                    ) : (
                        <span />
                    )}
                    <span className="text-muted">
                        Page {blogs.current_page} of {blogs.last_page}
                    </span>
                    {blogs.next_page_url ? (
                        <Link
                            href={blogs.next_page_url}
                            className="inline-flex items-center gap-2 font-semibold text-ink hover:text-accent"
                        >
                            Older <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    ) : (
                        <span />
                    )}
                </nav>
            )}
        </Container>
    );
}

Index.layout = (page) => <FacilitySite>{page}</FacilitySite>;
