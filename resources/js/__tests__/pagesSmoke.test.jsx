import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

/*
 * Renders the pages reworked onto shared forms and tables with realistic
 * props, so a wiring mistake (missing import, wrong prop) fails here rather
 * than in the browser.
 */
vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children, href, ...props }) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
    router: { visit: vi.fn(), post: vi.fn(), on: vi.fn(() => () => {}) },
    usePage: () => ({ props: { auth: { user: { role: 'admin' } }, facility: { name: 'Demo' }, flash: {} } }),
    useForm: (initial) => ({
        data: initial,
        setData: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        reset: vi.fn(),
        transform: vi.fn(),
        processing: false,
        isDirty: false,
        errors: {},
    }),
}));
vi.mock('@/Layouts/AuthenticatedLayout', () => {
    const Layout = ({ children }) => <div>{children}</div>;
    Layout.persistent = Layout;
    return { default: Layout };
});
vi.mock('react-filepond', () => ({ FilePond: () => null, registerPlugin: () => {} }));
vi.mock('filepond-plugin-image-preview', () => ({ default: {} }));

globalThis.route = (name) => `/${name}`;

const patient = {
    patient_id: 7,
    user: { first_name: 'Jane', last_name: 'Wanjiru', email: 'j@x.ke', phone: '0700' },
    date_of_birth: '1990-01-01T00:00:00Z',
    gender: 'female',
};

const pages = {
    'Telehealth/CallNotOpen': { reason: 'early', when: 'Tuesday, 29 December 2026, 9:00 AM', appointmentUrl: '/a' },
    'Admin/AuditLog/Index': {
        filters: { patient_id: 7 },
        patient: 'Jane Wanjiru',
        entries: {
            data: [
                {
                    id: 1,
                    at: '2026-12-28T08:00:00Z',
                    kind: 'changed',
                    what: 'Payment #3 updated',
                    who: 'Ann K',
                    role: 'admin',
                    patient_id: 7,
                    patient: 'Jane Wanjiru',
                    ip_address: '10.0.0.1',
                    changes: [{ field: 'Amount', old: '100.00', new: '200.00' }],
                },
            ],
        },
    },
    'Patients/Create': {},
    'Patients/Edit': { patient },
    'Insurances/Create': {},
    'Insurances/Edit': { insurance: { insurance_id: 1, name: 'AAR', is_active: true } },
    'Users/Create': { roles: [{ role_id: 1, role_name: 'lab_technician' }], departments: [] },
    'Users/Edit': {
        user: { user_id: 3, first_name: 'Ann', last_name: 'K', role: 'doctor' },
        roles: [{ role_id: 1, role_name: 'doctor' }],
        departments: [],
    },
    'Radiology/Create': { auth: { user: { role: 'doctor' } } },
    'Radiology/Edit': {
        radRequest: { request_id: 2, request_number: 'RAD-2', patient_id: 7 },
        preselected_patient_label: 'Jane',
        auth: { user: { role: 'doctor' } },
    },
    'Prescriptions/Create': { auth: { user: { role: 'doctor' } } },
    'Prescriptions/Edit': {
        prescription: { prescription_id: 4, patient_id: 7, items: [{ medication_id: 1, dosage: '1' }] },
        auth: { user: { role: 'doctor' } },
    },
    'FollowUps/Create': { recentConsultations: [], followUpTypes: { general: 'General' } },
    'FollowUps/Edit': {
        followUp: { follow_up_id: 5, follow_up_date: '2026-10-20', reason: 'Review', status: 'scheduled' },
        followUpTypes: { general: 'General' },
    },
    'Queue/Index': {
        queue: [{ id: 1, queue_number: 'A1', visit_type: 'walk_in', status: 'waiting', patient }],
        patients: [],
    },
    'Settings/ApiTokens': {
        tokens: [{ id: 1, name: 'Lab sync', created_at: '2026-10-01', expires_at: '2026-12-30', last_used_at: null }],
        lifetimes: [30, 90, 365],
        defaultLifetime: 90,
    },
    'DoctorBlockOuts/Index': {
        blockOuts: {
            data: [{ id: 1, block_date: '2026-10-20', doctor: { user: { first_name: 'A', last_name: 'B' } } }],
        },
        doctors: [],
    },
};

const modules = import.meta.glob('../Pages/**/*.jsx');

describe('reworked pages render', () => {
    for (const [name, props] of Object.entries(pages)) {
        it(name, async () => {
            const { default: Page } = await modules[`../Pages/${name}.jsx`]();
            const { container } = render(<Page auth={{ user: { role: 'admin' } }} {...props} />);
            expect(container.textContent.length).toBeGreaterThan(0);
        });
    }
});
