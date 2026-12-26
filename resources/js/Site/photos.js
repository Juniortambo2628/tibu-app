/**
 * Photos for the kit's `site.usePhotos()`: a key from public/assets/img/site
 * (each saved 600 and 1200 px wide), or a path or URL used as it is (a
 * facility's own pictures).
 */
export const PHOTO_ALT = {
    team: 'Three colleagues working together at a laptop',
    doctor: 'A doctor holding a clipboard',
    care: 'A clinician listening with a stethoscope',
    office: 'A smiling staff member at her desk',
};

export function photoUrl(key, width = 1200) {
    if (!key) {
        return '';
    }
    if (/^(https?:)?\//.test(key)) {
        return key;
    }
    return `/assets/img/site/${key}-${width <= 900 ? 600 : 1200}.webp`;
}

export const usePhotos = () => ({ url: photoUrl, alt: (key) => PHOTO_ALT[key] ?? '' });
