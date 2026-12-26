import { Container, Photo, PillLink } from '@okjt/site';
import { Mail } from 'lucide-react';
import FacilitySite from '@/Site/FacilitySite';
import { formatDateOnly } from '@/Utils/dateUtils';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';

/** One article from a facility's health journal. */
export default function Show({ blog }) {
    const here = typeof window === 'undefined' ? '' : window.location.href;
    const author = [blog.author?.first_name, blog.author?.last_name].filter(Boolean).join(' ');
    const share = [
        ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(here)}`],
        ['X', `https://x.com/intent/post?url=${encodeURIComponent(here)}&text=${encodeURIComponent(blog.title)}`],
        ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(`${blog.title} ${here}`)}`],
    ];

    return (
        <article className="pb-20 pt-6 sm:pt-10">
            <Container>
                <div className="relative isolate min-h-[18rem] overflow-hidden rounded-[2rem] sm:min-h-[26rem]">
                    <Photo
                        image={blog.image_path ? resolvePublicImageUrl(blog.image_path) : 'care'}
                        alt=""
                        eager
                        className="-z-10"
                    />
                </div>
                <div className="okjt-card relative mx-auto -mt-16 max-w-3xl rounded-[2rem] border border-line bg-surface p-6 sm:-mt-24 sm:p-12">
                    {blog.tags?.length > 0 && (
                        <ul className="flex flex-wrap gap-2" aria-label="Topics">
                            {blog.tags.map((tag) => (
                                <li key={tag} className="rounded-full bg-tint px-3 py-1 text-sm text-body">
                                    {tag}
                                </li>
                            ))}
                        </ul>
                    )}
                    <h1 className="mt-5 !font-display text-3xl !font-light leading-tight tracking-tight !text-ink sm:text-5xl">
                        {blog.title}
                    </h1>
                    <p className="mt-4 text-sm text-muted">
                        {[author, formatDateOnly(blog.published_at || blog.created_at)].filter(Boolean).join(' · ')}
                    </p>
                    <div className="mt-8 space-y-4 border-t border-line pt-8 text-lg leading-relaxed text-body">
                        {blog.content
                            .split('\n')
                            .filter((para) => para.trim())
                            .map((para, i) => (
                                <p key={i}>{para}</p>
                            ))}
                    </div>
                    <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
                        <PillLink to="/blogs" variant="outline" size="sm">
                            All articles
                        </PillLink>
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span className="text-muted">Share:</span>
                            {share.map(([label, href]) => (
                                <a
                                    key={label}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-accent hover:underline"
                                >
                                    {label}
                                </a>
                            ))}
                            <a
                                href={`mailto:?subject=${encodeURIComponent(blog.title)}&body=${encodeURIComponent(here)}`}
                                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                            >
                                <Mail className="h-4 w-4" aria-hidden="true" /> Email
                            </a>
                        </div>
                    </div>
                </div>
            </Container>
        </article>
    );
}

Show.layout = (page) => <FacilitySite>{page}</FacilitySite>;
