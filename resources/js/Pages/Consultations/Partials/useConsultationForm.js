/**
 * Field helpers shared by the consultation Create and Edit pages: nested
 * history objects, the obstetric-history repeater, and the requested
 * labs / services / procedures pickers. The page owns the useForm() state.
 */
const EMPTY_OBSTETRIC_RECORD = {
    year: '',
    place_of_birth: '',
    duration: '',
    mode_of_delivery: '',
    outcome: '',
    sex: '',
    weight: '',
    complications: '',
};

function groupByCategory(items) {
    return items.reduce((groups, item) => {
        const cat = item.category || 'Other';
        (groups[cat] ||= []).push(item);
        return groups;
    }, {});
}

export default function useConsultationForm({
    data,
    setData,
    lab_test_types = [],
    procedure_services = [],
    medical_procedures = [],
}) {
    const setNestedData = (parent, key, value) => setData(parent, { ...data[parent], [key]: value });

    const addObstetricRecord = () => setData('past_obstetric', [...data.past_obstetric, { ...EMPTY_OBSTETRIC_RECORD }]);
    const removeObstetricRecord = (index) =>
        setData(
            'past_obstetric',
            data.past_obstetric.filter((_, i) => i !== index),
        );
    const updateObstetricRecord = (index, field, value) =>
        setData(
            'past_obstetric',
            data.past_obstetric.map((record, i) => (i === index ? { ...record, [field]: value } : record)),
        );

    // Adds catalogue item `id` to the `field` list once; `pick` shapes the stored entry.
    const adder = (field, catalogue, key, pick) => (id) => {
        if (!id) return;
        const item = catalogue.find((c) => c[key] == id);
        if (item && !data[field].find((c) => c[key] == id)) {
            setData(field, [...data[field], pick(item)]);
        }
    };
    const remover = (field, key) => (id) =>
        setData(
            field,
            data[field].filter((c) => c[key] != id),
        );
    const pickTest = (t) => ({ test_type_id: t.test_type_id, test_name: t.test_name, category: t.category });

    return {
        setNestedData,
        addObstetricRecord,
        removeObstetricRecord,
        updateObstetricRecord,
        addProcedure: adder('requested_procedures', medical_procedures, 'procedure_id', (p) => ({
            procedure_id: p.procedure_id,
            name: p.name,
            category: p.category,
        })),
        removeProcedure: remover('requested_procedures', 'procedure_id'),
        addLab: adder('requested_labs', lab_test_types, 'test_type_id', pickTest),
        removeLab: remover('requested_labs', 'test_type_id'),
        addServiceItem: adder('requested_service_items', procedure_services, 'test_type_id', pickTest),
        removeServiceItem: remover('requested_service_items', 'test_type_id'),
        labsByCategory: groupByCategory(lab_test_types),
        servicesByCategory: groupByCategory(procedure_services),
    };
}
