import { usePage } from '@inertiajs/react';

/**
 * The current facility's branding and contact details (shared by the server
 * as the `facility` prop — see App\Support\FacilityBranding):
 * { name, logo_url, contact_email, contact_phone, contact_address,
 *   telehealth_fee, mpesa_till_number }.
 *
 * Never hardcode a clinic's name, logo, address or payment details: every
 * facility on Tibu has its own.
 */
export function useFacility() {
    return usePage().props.facility ?? {};
}

/**
 * The official Tibu brand: { name, color, mark, emblem }, shared by the
 * server as the `brand` prop (App\Support\TibuBrand). Never hardcode the paths.
 */
export function useBrand() {
    return usePage().props.brand ?? {};
}

/** "KES 4,000" style amount for display. */
export function formatKes(amount) {
    const value = Number(amount) || 0;
    return `KES ${value.toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
}
