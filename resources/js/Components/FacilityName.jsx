import { useFacility } from '@/Utils/useFacility';

/** The current facility's name, for use inside JSX text. */
export default function FacilityName({ fallback = 'Tibu' }) {
    const facility = useFacility();

    return <>{facility.name || fallback}</>;
}
