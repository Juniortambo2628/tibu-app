<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Support\Colour;
use App\Support\FacilityBranding;
use App\Support\Permissions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Branding (Onboarding v2, phase 2b): the facility's name, logo, favicon,
 * colour and contact details, with a live preview. Open in setup mode; the
 * same page serves verified facilities.
 */
class BrandingController extends Controller
{
    private const TEXT_KEYS = ['clinic_name', 'contact_email', 'contact_phone', 'contact_address', 'contact_hours'];

    public function edit(): Response
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);

        $settings = FacilityBranding::settings();

        return Inertia::render('Setup/Branding', [
            'values' => [
                ...collect(self::TEXT_KEYS)->mapWithKeys(fn ($k) => [$k => $settings[$k] ?? ''])->all(),
                'clinic_name' => FacilityBranding::name($settings),
                'brand_color' => FacilityBranding::brandColor($settings) ?? '',
            ],
            'logoUrl' => FacilityBranding::logoUrl($settings),
            'hasLogo' => filled($settings['clinic_logo'] ?? null),
            'faviconUrl' => FacilityBranding::faviconUrl($settings),
            'contrast' => ['min' => Colour::MIN_CONTRAST, 'good' => Colour::GOOD_CONTRAST],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);

        $data = $request->validate([
            'clinic_name' => ['required', 'string', 'max:120'],
            'contact_email' => ['nullable', 'email', 'max:255'],
            'contact_phone' => ['nullable', 'string', 'max:32', 'regex:/^\+?[0-9 ()-]{7,}$/'],
            'contact_address' => ['nullable', 'string', 'max:255'],
            'contact_hours' => ['nullable', 'string', 'max:255'],
            'brand_color' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/', function ($attribute, $value, $fail) {
                if (Colour::contrastWithWhite($value) < Colour::MIN_CONTRAST) {
                    $fail('White text is hard to read on this colour. Choose a darker one.');
                }
            }],
            'logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:1024'],
            'favicon' => ['nullable', 'file', 'mimes:png,ico', 'max:256'],
            'remove_logo' => ['nullable', 'boolean'],
            'remove_favicon' => ['nullable', 'boolean'],
        ], [
            'contact_phone.regex' => 'Enter a phone number, e.g. +254 712 345 678.',
            'brand_color.regex' => 'Choose a colour like #1f4fa8.',
        ]);

        foreach (self::TEXT_KEYS as $key) {
            $this->put($key, $data[$key] ?? null, 'contact');
        }
        $this->put('brand_color', isset($data['brand_color']) ? strtolower($data['brand_color']) : null, 'branding', 'Brand colour');

        $this->file($request, 'logo', 'clinic_logo', 'Logo');
        $this->file($request, 'favicon', 'clinic_favicon', 'Browser tab icon');

        return back()->with('success', 'Branding saved.');
    }

    private function put(string $key, ?string $value, string $group, ?string $label = null): void
    {
        // Existing settings keep their group and label (the website settings page uses them).
        $setting = Setting::query()->firstOrNew(['key' => $key], ['group' => $group, 'label' => $label]);
        $setting->value = $value ?? '';
        $setting->save();
    }

    /** Store a new upload (or remove the current one) for a branding setting. */
    private function file(Request $request, string $field, string $key, string $label): void
    {
        $current = Setting::query()->where('key', $key)->value('value');

        if ($request->hasFile($field)) {
            $path = $request->file($field)->store('branding', 'public');
        } elseif ($request->boolean("remove_{$field}")) {
            $path = '';
        } else {
            return;
        }

        if ($current && ! preg_match('#^(https?://|/)#', $current)) {
            Storage::disk('public')->delete($current);
        }

        $this->put($key, $path, 'branding', $label);
    }
}
