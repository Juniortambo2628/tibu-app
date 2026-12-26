import { usePage } from '@inertiajs/react';
import { LegalPage } from '@okjt/site';
import FacilitySite from '@/Site/FacilitySite';

/** A facility's policies, in the kit's LegalPage (sidebar, contents, sections). */
const DOCUMENTS = {
    privacy: (name) => ({
        title: 'Privacy policy',
        intro: (
            <p>
                Welcome to {name}. We respect your privacy and are committed to protecting your personal data. This
                policy explains how we look after your personal data when you visit our website, and tells you about
                your privacy rights and how the law protects you.
            </p>
        ),
        sections: [
            {
                id: 'data-we-collect',
                title: 'Data we collect',
                body: (
                    <>
                        <p>
                            We may collect, use, store and transfer different kinds of personal data about you, which we
                            have grouped together as follows:
                        </p>
                        <ul>
                            <li>
                                <strong>Identity data:</strong> first name, last name, username and title.
                            </li>
                            <li>
                                <strong>Contact data:</strong> billing address, email address and telephone numbers.
                            </li>
                            <li>
                                <strong>Medical data:</strong> consultations, prescriptions and lab reports.
                            </li>
                            <li>
                                <strong>Technical data:</strong> internet protocol (IP) address, your sign-in data,
                                browser type and version.
                            </li>
                        </ul>
                    </>
                ),
            },
            {
                id: 'how-we-use-it',
                title: 'How we use your data',
                body: (
                    <>
                        <p>
                            We will only use your personal data when the law allows us to. Most commonly, we will use
                            your personal data in the following circumstances:
                        </p>
                        <ul>
                            <li>
                                Where we need to perform the contract we are about to enter into or have entered into
                                with you.
                            </li>
                            <li>
                                Where it is necessary for our legitimate interests and your interests and fundamental
                                rights do not override those interests.
                            </li>
                            <li>Where we need to comply with a legal or regulatory obligation.</li>
                        </ul>
                    </>
                ),
            },
            {
                id: 'security',
                title: 'Security',
                body: (
                    <p>
                        We have put in place appropriate security measures to prevent your personal data from being
                        accidentally lost, used or accessed in an unauthorised way, altered or disclosed. We also limit
                        access to your personal data to those employees, agents, contractors and other third parties who
                        have a business need to know.
                    </p>
                ),
            },
        ],
    }),
    cookies: () => ({
        title: 'Cookie policy',
        intro: <p>How we use cookies to improve your experience of this website.</p>,
        sections: [
            {
                id: 'what-are-cookies',
                title: 'What are cookies?',
                body: (
                    <p>
                        Cookies are small text files placed on your computer or mobile device when you browse websites.
                        They are widely used to make websites work, or work more efficiently, and to give information to
                        the owners of the site.
                    </p>
                ),
            },
            {
                id: 'how-we-use-cookies',
                title: 'How we use cookies',
                body: (
                    <>
                        <p>Our website uses cookies to:</p>
                        <ul>
                            <li>
                                <strong>Essential cookies:</strong> these are necessary for the website to work. They
                                include, for example, cookies that let you sign in to secure areas of our website.
                            </li>
                            <li>
                                <strong>Analytical and performance cookies:</strong> these let us recognise and count
                                visitors and see how they move around our website.
                            </li>
                            <li>
                                <strong>Functionality cookies:</strong> these recognise you when you return to our
                                website, so we can personalise our content for you.
                            </li>
                        </ul>
                    </>
                ),
            },
            {
                id: 'managing-cookies',
                title: 'Managing cookies',
                body: (
                    <>
                        <p>
                            Most browsers let you refuse cookies and delete them. The way to do so varies from browser
                            to browser and from version to version. You can find up-to-date information about blocking
                            and deleting cookies here:
                        </p>
                        <ul>
                            <li>
                                <a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener">
                                    Chrome
                                </a>
                            </li>
                            <li>
                                <a
                                    href="https://support.mozilla.org/en-US/kb/enable-and-disable-cookies-website-preferences"
                                    target="_blank"
                                    rel="noopener"
                                >
                                    Firefox
                                </a>
                            </li>
                            <li>
                                <a
                                    href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09"
                                    target="_blank"
                                    rel="noopener"
                                >
                                    Microsoft Edge
                                </a>
                            </li>
                        </ul>
                    </>
                ),
            },
        ],
    }),
    terms: (name) => ({
        title: 'Terms of service',
        intro: <p>Our terms and conditions of use.</p>,
        sections: [
            {
                id: 'acceptance',
                title: 'Acceptance of terms',
                body: (
                    <p>
                        By accessing and using {name}, you accept and agree to be bound by the terms and provisions of
                        this agreement. When using this website's particular services, you are also subject to any
                        guidelines or rules posted for those services.
                    </p>
                ),
            },
            {
                id: 'service',
                title: 'Description of service',
                body: (
                    <p>
                        {name} provides hospital management services, including appointment booking, patient records and
                        lab result tracking. Any new features that add to or improve the current service are subject to
                        these terms of service.
                    </p>
                ),
            },
            {
                id: 'conduct',
                title: 'User conduct',
                body: (
                    <>
                        <p>
                            All information, data, text, software, music, sound, photographs, graphics, video, messages
                            or other materials, whether publicly posted or privately transmitted, are the sole
                            responsibility of the person they came from.
                        </p>
                        <ul>
                            <li>You agree not to use the service to upload or send any unlawful or harmful content.</li>
                            <li>You agree not to impersonate any person or entity.</li>
                            <li>You agree not to forge headers or otherwise manipulate identifiers.</li>
                        </ul>
                    </>
                ),
            },
            {
                id: 'termination',
                title: 'Termination',
                body: (
                    <p>
                        You agree that {name} may, in certain circumstances and without prior notice, immediately end
                        your account and access to the service.
                    </p>
                ),
            },
        ],
    }),
};

export default function Legal({ document }) {
    const name = usePage().props.facility?.name || 'this facility';
    return <LegalPage {...DOCUMENTS[document](name)} />;
}

Legal.layout = (page) => <FacilitySite bare>{page}</FacilitySite>;
