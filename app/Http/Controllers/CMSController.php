<?php

namespace App\Http\Controllers;

use App\Models\ServiceTab;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Inertia\Inertia;

class CMSController extends Controller
{
    public function index()
    {
        return Inertia::render('CMS/Settings', [
            'settings' => Setting::all()->groupBy('group'),
            'serviceTabs' => ServiceTab::orderBy('sort_order')->get(),
        ]);
    }

    public function update(Request $request)
    {
        $settings = Setting::all()->keyBy('key');

        $rules = ['settings' => ['required', 'array']];
        $names = [];
        foreach ($settings as $key => $setting) {
            $rules["settings.{$key}"] = match (true) {
                $request->hasFile("settings.{$key}") && $setting->type === 'image' => ['image', 'mimes:png,jpg,jpeg,webp,gif', 'max:4096'],
                $key === 'tax_rate' => ['nullable', 'numeric', 'between:0,100'],
                str_ends_with($key, '_url') => ['nullable', 'url:http,https', 'max:255'],
                $setting->type === 'textarea' => ['nullable', 'string', 'max:10000'],
                default => ['nullable', 'string', 'max:1000'],
            };
            $names["settings.{$key}"] = strtolower($setting->label ?: str_replace('_', ' ', $key));
        }
        $values = $request->validate($rules, [], $names)['settings'];

        foreach ($values as $key => $value) {
            $setting = $settings->get($key);
            if (! $setting) {
                continue;
            }
            if ($value instanceof UploadedFile) {
                $value = $value->store('cms', 'public');
            } elseif ($setting->type === 'image') {
                continue; // The page sends the current image's path back; only an upload changes it.
            }

            $setting->update(['value' => $value]);
        }

        return back()->with('success', 'Settings updated successfully.');
    }

    public function updateServiceTabs(Request $request)
    {
        $tabs = $request->validate([
            'tabs' => ['present', 'array', 'max:20'],
            'tabs.*.id' => ['nullable', 'integer'],
            'tabs.*.title' => ['required', 'string', 'max:191'],
            'tabs.*.icon' => ['nullable', 'string', 'max:60'],
            'tabs.*.content_title' => ['nullable', 'string', 'max:191'],
            'tabs.*.content_lead' => ['nullable', 'string', 'max:191'],
            'tabs.*.content_body' => ['nullable', 'string', 'max:10000'],
        ])['tabs'];

        foreach ($tabs as $index => $tabData) {
            $id = $tabData['id'] ?? null;
            $data = [
                'title' => $tabData['title'],
                'icon' => $tabData['icon'] ?? 'stethoscope',
                'content_title' => $tabData['content_title'] ?? null,
                'content_lead' => $tabData['content_lead'] ?? null,
                'content_body' => $tabData['content_body'] ?? null,
                'sort_order' => $index,
            ];

            if ($id) {
                ServiceTab::where('id', $id)->update($data);
            } else {
                ServiceTab::create($data);
            }
        }

        return back()->with('success', 'Service tabs updated successfully.');
    }
}
