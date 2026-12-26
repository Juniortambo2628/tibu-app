import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Icon from '@/Ui/Icon';

function SortableItem({ id, label }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className="mb-2 flex cursor-grab items-center rounded-full border border-tone-100 bg-surface px-6 py-4 transition-shadow hover:shadow-md active:cursor-grabbing"
        >
            <Icon name="grip-vertical" className="mr-4 text-faint" />
            <span className="font-semibold text-body first-letter:uppercase">{label.replace(/_/g, ' ')}</span>
            <div className="ml-auto inline-flex items-center px-2.5 py-0.5 text-xs font-semibold bg-tint text-muted rounded-full">
                Drag to reorder
            </div>
        </div>
    );
}

export default function SectionOrder({ value, onChange }) {
    const sections = value.split(',').filter(Boolean);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    function handleDragEnd(event) {
        const { active, over } = event;

        if (over && active.id !== over.id) {
            const oldIndex = sections.indexOf(active.id);
            const newIndex = sections.indexOf(over.id);
            const newOrder = arrayMove(sections, oldIndex, newIndex);
            onChange(newOrder.join(','));
        }
    }

    return (
        <section aria-labelledby="section-order" className="rounded-2xl bg-tint p-6 shadow-sm">
            <h2 id="section-order" className="mb-6 flex items-center text-base font-semibold text-muted">
                <Icon name="sort-numeric-down" className="mr-2" /> Landing page layout
            </h2>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={sections} strategy={verticalListSortingStrategy}>
                    {sections.map((id) => (
                        <SortableItem key={id} id={id} label={id} />
                    ))}
                </SortableContext>
            </DndContext>
            <p className="mb-0 mt-4 text-xs text-muted">
                <Icon name="info-circle" className="mr-1" /> These sections appear on the landing page in the order
                shown above.
            </p>
        </section>
    );
}
