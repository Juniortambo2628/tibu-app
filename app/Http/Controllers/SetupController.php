<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use App\Models\User;
use App\Onboarding\DocumentTypes;
use App\Support\FacilityBranding;
use App\Support\Permissions;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The setup checklist a facility sees while it is in setup mode (Onboarding
 * v2): what it can do now, and what opens once OKJTech verifies it.
 */
class SetupController extends Controller
{
    public function index(): Response
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);

        $settings = FacilityBranding::settings();
        $admins = User::query()->whereHas('roleRelation', fn ($q) => $q->where('role_name', 'admin'))->count();
        // The live row, so submitting for review shows on the very next request.
        $tenant = Tenant::query()->find(tenant('id'));
        $inSetup = $tenant?->inSetup() ?? false;
        $inReview = $tenant?->inReview() ?? false;

        $facilityRequest = FacilityRequest::query()->where('tenant_id', tenant('id'))->latest()->first() ?? new FacilityRequest;
        $required = DocumentTypes::requiredTypes($facilityRequest);
        $docsTotal = count($required);
        $docsDone = FacilityDocument::query()->where('tenant_id', tenant('id'))->whereIn('type', $required)->count();

        // Each step: done is true/false, or null when it is just a link (preview)
        // or not built yet (soon).
        $steps = [
            ['key' => 'email', 'title' => 'Confirm your email', 'done' => true],
            ['key' => 'password', 'title' => 'Choose your password', 'done' => true],
            [
                'key' => 'branding', 'title' => 'Add your logo, colour and contact details',
                'text' => 'Patients see these on your public pages, receipts and emails.',
                'done' => filled($settings['clinic_logo'] ?? null) || FacilityBranding::brandColor($settings) !== null,
                'route' => 'setup.branding',
            ],
            [
                'key' => 'preview', 'title' => 'Preview your public pages',
                'text' => 'Only your staff can see them until you are verified. Edit the text under Website settings.',
                'done' => null, 'route' => 'welcome', 'external' => true,
            ],
            [
                'key' => 'co_admin', 'title' => 'Invite a co-administrator',
                'text' => 'A second admin means you are never locked out. They get an email to choose a password.',
                'done' => $admins > 1, 'invite' => true,
            ],
            [
                'key' => 'security', 'title' => 'Secure your sign-in',
                'text' => 'Add a passkey, or turn on two-step sign-in with an authenticator app.',
                'done' => (request()->user()?->hasTwoFactor() ?? false) || (request()->user()?->passkeys()->exists() ?? false),
                'route' => 'security.edit',
            ],
            [
                'key' => 'documents', 'title' => 'Upload your documents and submit them for review',
                'text' => $inReview
                    ? 'Submitted on '.$facilityRequest->submitted_at?->format('j M Y').'. Our team is checking them.'
                    : "We check them against the official registers. {$docsDone} of {$docsTotal} required uploaded; submit them once they are all in.",
                'done' => $inReview || ! $inSetup, 'route' => 'setup.documents',
            ],
        ];

        return Inertia::render('Setup/Index', [
            'facilityName' => FacilityBranding::name($settings),
            'inSetup' => $inSetup,
            'inReview' => $inReview,
            // From the Tibu reviewer (phase 5): what to fix before verification.
            'changesNote' => $inSetup && $facilityRequest->changes_requested_at ? $facilityRequest->changes_note : null,
            'steps' => array_map(fn ($s) => [
                ...$s,
                'url' => isset($s['route']) ? route($s['route']) : null,
            ], $steps),
        ]);
    }
}
