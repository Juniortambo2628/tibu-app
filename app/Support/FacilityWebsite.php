<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\ServiceTab;
use App\Models\Setting;
use Illuminate\Database\QueryException;

/**
 * What a facility's website pages (resources/js/Pages/Website) share: the
 * website settings from the CMS and the facility's services, shared as the
 * `website` prop on those pages only (HandleInertiaRequests).
 *
 * Only the settings the website shows are sent, never the whole settings
 * table.
 */
final class FacilityWebsite
{
    public const CMS_KEYS = [
        'hero_title',
        'hero_subtitle',
        'hero_slide_1',
        'hero_slide_2',
        'hero_slide_3',
        'hero_slide_4',
        'about_title',
        'about_description',
        'about_image',
        'contact_address',
        'contact_phone',
        'contact_email',
        'contact_hours',
        'contact_maps_url',
        'instagram_url',
        'facebook_url',
        'linkedin_url',
        'landing_page_order',
    ];

    /** @return array{cms: array<string, string>, services: list<array{id: int, title: string, image_path: ?string}>} */
    public static function toArray(): array
    {
        try {
            return [
                'cms' => Setting::query()->whereIn('key', self::CMS_KEYS)->pluck('value', 'key')->all(),
                'services' => ServiceTab::query()->orderBy('sort_order')->get(['id', 'title', 'image_path'])->all(),
            ];
        } catch (QueryException) {
            // The facility database isn't migrated yet (e.g. during provisioning).
            return ['cms' => [], 'services' => []];
        }
    }
}
