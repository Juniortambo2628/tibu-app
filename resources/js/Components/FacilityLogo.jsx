import { useBrand, useFacility } from '@/Utils/useFacility';

/**
 * The current facility's logo (uploaded under Website settings → Branding),
 * falling back to the Tibu mark. Never hardcode a clinic logo: every
 * facility has its own. If the facility's logo fails to load, the Tibu mark is
 * tried first; a caller's onError runs only if that fails too.
 */
export default function FacilityLogo({ alt, onError, ...props }) {
    const facility = useFacility();
    const brand = useBrand();

    return (
        <img
            src={facility.logo_url || brand.mark}
            alt={alt ?? facility.name ?? brand.name}
            onError={(e) => {
                if (brand.mark && !e.currentTarget.src.endsWith(brand.mark)) {
                    e.currentTarget.src = brand.mark;
                    return;
                }
                onError?.(e);
            }}
            {...props}
        />
    );
}
