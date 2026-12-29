import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { Container, FeatureExplorer, ImageCard, PhotoHero, PillLink, SectionHeading } from '@okjt/site';
import { ArrowRight, Clock, HeartHandshake, Mail, MapPin, Phone, Stethoscope, UserRound, Video } from 'lucide-react';
import FacilitySite, { facilityPhotos } from '@/Site/FacilitySite';
import { serviceIcon } from '@/Site/serviceIcons';
import { FeatureCard, Field, InlineNotice, PillButton, Tile } from '@/Site/ui';
import { resolvePublicImageUrl } from '@/Utils/imageUtils';
import { todayISO } from '@/Utils/dateUtils';

const SECTIONS = 'hero,appointment,about,services,blog,contact';

// Shown until the facility adds its own services (CMS → Services).
const DEFAULT_SERVICES = [
    { title: 'Consultations', icon: 'user-doctor' },
    { title: 'Laboratory', icon: 'microscope' },
    { title: 'Pharmacy', icon: 'pills' },
    { title: 'Emergency care', icon: 'truck-medical' },
];

/** Stock photos for articles without a picture of their own. */
const ARTICLE_PHOTOS = ['care', 'doctor', 'office'];

function Section({ id, white = false, children }) {
    return (
        <section id={id} className={`scroll-mt-24 py-20 sm:py-28 ${white ? 'bg-surface' : ''}`}>
            <Container>{children}</Container>
        </section>
    );
}

function Hero({ cms, name, signedIn, services }) {
    const cards = (services.length ? services : DEFAULT_SERVICES).slice(0, 4);
    return (
        <PhotoHero
            image={facilityPhotos(cms).hero}
            eyebrow={cms.hero_subtitle || 'Quality, compassionate care for you and your family'}
            title={cms.hero_title || name}
            text="Exceptional, compassionate care for every stage of your life."
            tall
            after={
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {cards.map((service) => (
                        <Tile
                            key={service.title}
                            icon={serviceIcon(service.icon)}
                            title={service.title}
                            to="/#services"
                        >
                            {service.content_lead || 'See what we offer.'}
                        </Tile>
                    ))}
                </div>
            }
        >
            {signedIn ? (
                <PillLink to="/dashboard" variant="light" size="lg">
                    Go to your dashboard
                </PillLink>
            ) : (
                <>
                    <PillLink to="/#appointment" variant="light" size="lg">
                        Book a visit
                    </PillLink>
                    <PillLink to="/login/patient" variant="glass" size="lg" arrow>
                        Patient portal
                    </PillLink>
                </>
            )}
        </PhotoHero>
    );
}

/** A guest books a visit; they get a patient account and an email with the details. */
function Appointment() {
    const form = useForm({ name: '', email: '', phone: '', date: '', time: '', type: 'in_person', reason: '' });
    const field = (key) => ({
        id: `appointment-${key}`,
        name: key,
        value: form.data[key],
        onChange: (e) => form.setData(key, e.target.value),
        error: form.errors[key],
    });
    const submit = (e) => {
        e.preventDefault();
        form.post(route('appointments.guest.store'), { preserveScroll: true });
    };

    return (
        <Section id="appointment" white>
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <SectionHeading
                        align="left"
                        eyebrow="Appointments"
                        title="Book your visit"
                        text="Choose a day and time that suits you, in person or by video. We'll email you to confirm."
                    />
                    <div className="mt-10 grid gap-4">
                        <FeatureCard icon={UserRound} title="New here?">
                            We'll open a patient account for you and email your sign-in details.
                        </FeatureCard>
                        <FeatureCard icon={Video} title="Video visits">
                            Choose a video consultation and we'll send you a secure link.
                        </FeatureCard>
                    </div>
                    <p className="mt-6 text-sm text-soft">
                        Already a patient?{' '}
                        <a href={route('login.patient')} className="font-semibold text-accent hover:underline">
                            Sign in to the patient portal
                        </a>
                    </p>
                </div>
                <form
                    onSubmit={submit}
                    noValidate
                    className="okjt-card grid grid-cols-1 gap-5 rounded-[2rem] border border-line bg-paper p-6 sm:grid-cols-2 sm:p-10 lg:col-span-7"
                >
                    <Field
                        {...field('name')}
                        label="Full name"
                        required
                        autoComplete="name"
                        className="sm:col-span-2"
                    />
                    <Field {...field('email')} type="email" label="Email" required autoComplete="email" />
                    <Field {...field('phone')} type="tel" label="Mobile number" required autoComplete="tel" />
                    <Field {...field('date')} type="date" label="Preferred date" required min={todayISO()} />
                    <Field {...field('time')} type="time" label="Preferred time" required />
                    <Field
                        {...field('type')}
                        as="select"
                        label="Type of visit"
                        options={[
                            ['in_person', 'In person'],
                            ['telehealth', 'Video consultation'],
                        ]}
                        hint={
                            form.data.type === 'telehealth'
                                ? "We'll send you a secure video link for your consultation."
                                : undefined
                        }
                        className="sm:col-span-2"
                    />
                    <Field
                        {...field('reason')}
                        as="textarea"
                        label="Reason for your visit"
                        required
                        maxLength={500}
                        placeholder="Briefly describe your symptoms or what you'd like to see us about."
                        className="sm:col-span-2"
                    />
                    <div className="sm:col-span-2">
                        <PillButton type="submit" disabled={form.processing}>
                            {form.processing ? 'Booking…' : 'Book my visit'}{' '}
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </PillButton>
                    </div>
                </form>
            </div>
        </Section>
    );
}

function About({ cms, name }) {
    return (
        <Section id="about">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
                <ImageCard
                    image={facilityPhotos(cms).about}
                    title={name}
                    text="A comfortable, welcoming place for every patient, at every stage of life."
                    className="min-h-[26rem] lg:col-span-6"
                />
                <div className="lg:col-span-6">
                    <SectionHeading
                        align="left"
                        eyebrow="About us"
                        title={cms.about_title || `About ${name}`}
                        text={
                            cms.about_description ||
                            'Dedicated to providing high-quality, compassionate care to our community.'
                        }
                    />
                    <p className="mt-6 leading-relaxed text-soft">
                        We combine medical expertise with a personal touch, so every patient feels heard and cared for.
                    </p>
                    <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FeatureCard icon={Stethoscope} title="Expert clinicians">
                            Specialised care from a team that knows you.
                        </FeatureCard>
                        <FeatureCard icon={HeartHandshake} title="Compassion">
                            A gentle approach, whatever brings you in.
                        </FeatureCard>
                    </div>
                </div>
            </div>
        </Section>
    );
}

function Services({ serviceTabs }) {
    const groups = serviceTabs.map((tab) => ({
        id: String(tab.id),
        eyebrow: tab.title,
        title: tab.content_title || tab.title,
        summary: (
            <>
                {tab.content_lead && <p className="font-semibold text-ink">{tab.content_lead}</p>}
                {tab.content_body
                    ?.split('\n')
                    .filter((line) => line.trim())
                    .map((line, i) => (
                        <p key={i} className="mt-2">
                            {line}
                        </p>
                    ))}
            </>
        ),
        stats: [],
    }));

    return (
        <Section id="services" white>
            <SectionHeading
                eyebrow="Services"
                title="What we offer"
                text="Care for the whole family, from routine check-ups to specialist treatment."
            />
            <div className="mt-14">
                {groups.length ? (
                    <FeatureExplorer
                        groups={groups}
                        href={() => '/#appointment'}
                        linkLabel="Book a visit"
                        countLabel=""
                        label="Our services"
                    />
                ) : (
                    <InlineNotice>
                        We're updating our list of services. Please call us to ask what we offer.
                    </InlineNotice>
                )}
            </div>
        </Section>
    );
}

function Journal({ blogs }) {
    return (
        <Section id="blog">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <SectionHeading
                    align="left"
                    eyebrow="Health journal"
                    title="Latest health insights"
                    text="Staying informed is the first step towards a healthier life."
                />
                <PillLink to="/blogs" variant="outline" arrow className="self-start lg:self-auto">
                    All articles
                </PillLink>
            </div>
            {blogs.length ? (
                <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
                    {blogs.map((blog, i) => (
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
                            text={blog.excerpt || `${blog.content.substring(0, 100)}…`}
                            titleClass="text-xl sm:text-2xl"
                            className="min-h-[24rem]"
                        />
                    ))}
                </div>
            ) : (
                <div className="mt-14">
                    <InlineNotice>No articles yet. Check back soon.</InlineNotice>
                </div>
            )}
        </Section>
    );
}

function contactChannels(facility, cms) {
    const address = facility.contact_address || cms.contact_address;
    const phone = facility.contact_phone || cms.contact_phone;
    const email = facility.contact_email || cms.contact_email;
    return [
        address && {
            icon: MapPin,
            label: 'Visit us',
            value: address,
            href: cms.contact_maps_url || `https://maps.google.com/?q=${encodeURIComponent(address)}`,
            action: 'Get directions',
            external: true,
        },
        phone && {
            icon: Phone,
            label: 'Call us',
            value: phone,
            href: `tel:${phone.replace(/\s/g, '')}`,
            action: 'Call now',
        },
        email && { icon: Mail, label: 'Email us', value: email, href: `mailto:${email}`, action: 'Send an email' },
        {
            icon: Clock,
            label: 'Opening hours',
            value: facility.contact_hours || cms.contact_hours || 'Mon – Sat: 8:00 AM – 6:00 PM',
            href: '#appointment',
            action: 'Book a visit',
        },
    ].filter(Boolean);
}

function Contact({ facility, cms }) {
    const empty = { name: '', email: '', message: '' };
    const [data, setData] = useState(empty);
    const [errors, setErrors] = useState({});
    const [sending, setSending] = useState(false);
    const field = (key) => ({
        id: `contact-${key}`,
        name: key,
        value: data[key],
        onChange: (e) => setData({ ...data, [key]: e.target.value }),
        error: errors[key]?.[0],
    });

    const submit = async (e) => {
        e.preventDefault();
        setSending(true);
        setErrors({});
        try {
            const response = await axios.post(route('contact.store'), data);
            toast.success(response.data.message || 'Message sent. We will be in touch.');
            setData(empty);
        } catch (error) {
            setErrors(error.response?.data?.errors ?? {});
            toast.error(error.response?.data?.message || 'Something went wrong. Please try again.');
        } finally {
            setSending(false);
        }
    };

    return (
        <Section id="contact" white>
            <SectionHeading
                eyebrow="Contact"
                title="Get in touch"
                text="Questions about our services, appointments or your care? Our team is ready to help."
            />
            <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
                    {contactChannels(facility, cms).map(({ icon: Icon, label, value, href, action, external }) => (
                        <div key={label} className="okjt-card flex gap-4 rounded-3xl border border-line bg-paper p-5">
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-tint text-accent">
                                <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <div className="text-sm text-muted">{label}</div>
                                <div className="mt-0.5 break-words font-semibold text-ink">{value}</div>
                                <a
                                    href={href}
                                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                                    className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
                                >
                                    {action} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                            </div>
                        </div>
                    ))}
                </div>
                <form
                    onSubmit={submit}
                    noValidate
                    className="okjt-card grid grid-cols-1 content-start gap-5 rounded-[2rem] border border-line bg-paper p-6 sm:grid-cols-2 sm:p-10 lg:col-span-7"
                >
                    <div className="sm:col-span-2">
                        <h3 className="!font-display text-2xl !font-normal !text-ink">Send us a message</h3>
                        <p className="mt-1 text-sm text-soft">We usually reply within one working day.</p>
                    </div>
                    <Field {...field('name')} label="Full name" required autoComplete="name" />
                    <Field {...field('email')} type="email" label="Email" required autoComplete="email" />
                    <Field
                        {...field('message')}
                        as="textarea"
                        rows={5}
                        label="How can we help?"
                        required
                        className="sm:col-span-2"
                    />
                    <div className="sm:col-span-2">
                        <PillButton type="submit" disabled={sending}>
                            {sending ? 'Sending…' : 'Send message'}{' '}
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </PillButton>
                    </div>
                </form>
            </div>
        </Section>
    );
}

/** The health insurers the facility accepts (Admin → Insurances). */
function Insurers({ insurances }) {
    if (!insurances.length) {
        return null;
    }
    return (
        <section className="border-t border-line py-14">
            <Container>
                <h2 className="text-center text-sm font-semibold text-muted">Health insurance we accept</h2>
                <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
                    {insurances.map((insurer) => (
                        <li key={insurer.insurance_id}>
                            <img
                                src={insurer.logo_url}
                                alt={insurer.name}
                                className="h-12 w-auto max-w-[9rem] object-contain grayscale transition hover:grayscale-0"
                                loading="lazy"
                            />
                        </li>
                    ))}
                </ul>
            </Container>
        </section>
    );
}

/** A facility's website home page: its sections in the order the facility chose (CMS). */
export default function Home({ blogs = [], serviceTabs = [], insurances = [] }) {
    const { auth, facility = {}, website } = usePage().props;
    const cms = website?.cms ?? {};
    const name = facility?.name || 'Our facility';
    const signedIn = Boolean(auth?.user);

    const sections = {
        hero: () => <Hero key="hero" cms={cms} name={name} signedIn={signedIn} services={serviceTabs} />,
        appointment: () => (signedIn ? null : <Appointment key="appointment" />),
        about: () => <About key="about" cms={cms} name={name} />,
        services: () => <Services key="services" serviceTabs={serviceTabs} />,
        blog: () => <Journal key="blog" blogs={blogs} />,
        contact: () => <Contact key="contact" facility={facility ?? {}} cms={cms} />,
    };

    return (
        <>
            {(cms.landing_page_order || SECTIONS)
                .split(',')
                .map((section) => sections[section.trim()]?.())
                .filter(Boolean)}
            <Insurers insurances={insurances} />
        </>
    );
}

/** The nav sits over the hero photo, when the hero comes first. */
const heroFirst = (props) => (props.website?.cms?.landing_page_order || SECTIONS).split(',')[0].trim() === 'hero';

Home.layout = (page) => <FacilitySite overlay={heroFirst(page.props)}>{page}</FacilitySite>;
