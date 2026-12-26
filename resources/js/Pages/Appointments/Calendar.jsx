import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { CARD } from '@/Ui/DashboardPanel';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';

export default function Calendar({ appointments, auth }) {
    const calendarEvents = appointments.map((apt) => ({
        id: apt.id,
        title: apt.title,
        start: apt.start,
        backgroundColor:
            apt.status === 'cancelled'
                ? 'var(--color-red-600)'
                : apt.status === 'completed'
                  ? 'var(--color-emerald-600)'
                  : 'var(--color-accent)',
        textColor: 'var(--color-white)',
        extendedProps: {
            status: apt.status,
        },
    }));

    const handleEventClick = (info) => {
        router.visit(route('appointments.show', info.event.id));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Schedules & Appointments"
            breadcrumbs={[
                { label: 'Appointments', url: route('appointments.index') },
                { label: 'Calendar View', active: true },
            ]}
        >
            <Head title="Appointments Calendar" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'List view',
                        icon: 'list',
                        href: route('appointments.index'),
                        color: 'gray',
                    },
                    auth.user.role !== 'patient' && {
                        label: 'Book visit',
                        icon: 'plus',
                        href: route('appointments.create'),
                    },
                ].filter(Boolean)}
            />

            <div className={`${CARD} tibu-calendar p-4`}>
                <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                    initialView="dayGridMonth"
                    headerToolbar={{
                        left: 'prev,next today',
                        center: 'title',
                        right: 'dayGridMonth,timeGridWeek,timeGridDay',
                    }}
                    events={calendarEvents}
                    eventClick={handleEventClick}
                    eventTimeFormat={{
                        hour: 'numeric',
                        minute: '2-digit',
                        meridiem: 'short',
                    }}
                    height="auto"
                />
            </div>
        </AuthenticatedLayout>
    );
}

Calendar.layout = AuthenticatedLayout.persistent;
