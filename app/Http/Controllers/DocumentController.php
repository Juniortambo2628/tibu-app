<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Jobs\ExtractDocument;
use App\Mail\Onboarding\DocumentsSubmitted;
use App\Models\CentralUser;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Models\Tenant;
use App\Onboarding\DocumentTypes;
use App\Onboarding\Expiry;
use App\Support\Permissions;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * The facility's verification documents (Onboarding v2, phase 3): a checklist
 * built from its Get Started answers, with upload, replace, view and delete.
 * Files go to the private "onboarding" disk, one current file per document type.
 *
 * Once every required document is in, the facility submits them for review
 * (verification_status "in_review"); uploads pause until the team verifies it
 * or asks for changes.
 */
class DocumentController extends Controller
{
    public function index(): Response
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);

        $request = $this->facilityRequest();
        $documents = FacilityDocument::query()->where('tenant_id', tenant('id'))->get()->keyBy('type');

        $slots = array_map(function (array $slot) use ($documents) {
            $doc = $documents->get($slot['type']);

            return [
                ...$slot,
                'document' => $doc ? [
                    'id' => $doc->id,
                    'name' => $doc->original_name,
                    'size' => $doc->size,
                    'status' => $doc->status,
                    'reject_reason' => $doc->reject_reason,
                    'read' => $doc->status === FacilityDocument::EXTRACTED ? count($doc->fields ?? []) : null,
                    'unreadable' => $doc->extraction['error'] ?? null,
                    'uploaded' => $doc->updated_at->format('j M Y, H:i'),
                    'uploaded_by' => $doc->uploaded_by,
                    'url' => route('setup.documents.show', $doc->id),
                    // Phase 7: the renewal prompt, from the same reminder rules as the emails.
                    'expires' => $doc->expires_on ? [
                        'date' => $doc->expires_on->format('j M Y'),
                        'past' => $doc->expires_on->endOfDay()->isPast(),
                        'soon' => Expiry::due($doc->type, CarbonImmutable::parse($doc->expires_on->toDateString()), CarbonImmutable::now('Africa/Nairobi')) !== null,
                    ] : null,
                ] : null,
            ];
        }, DocumentTypes::checklist($request));

        $required = DocumentTypes::requiredTypes($request);
        $tenant = $this->tenant();

        return Inertia::render('Setup/Documents', [
            'slots' => $slots,
            'legalForm' => $request->legal_form ?? DocumentTypes::defaultLegalForm($request->ownership),
            'legalForms' => DocumentTypes::LEGAL_FORMS,
            'askLegalForm' => $request->exists && DocumentTypes::defaultLegalForm($request->ownership) === null,
            'progress' => [
                'done' => count(array_intersect($required, $documents->keys()->all())),
                'total' => count($required),
            ],
            // Submitting for review (only while in setup) and what still blocks it.
            'review' => [
                'status' => $tenant->verification_status,
                'submitted' => $request->submitted_at?->format('j M Y, H:i'),
                'missing' => $tenant->verification_status === Tenant::SETUP ? $this->missing($request) : [],
            ],
            'accept' => '.'.implode(',.', DocumentTypes::MIMES),
            'maxMb' => DocumentTypes::MAX_KB / 1024,
        ]);
    }

    /**
     * Send the documents to the Tibu team: every required document must be
     * uploaded and none of them rejected.
     */
    public function submit(): RedirectResponse
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);
        $tenant = $this->tenant();
        $facilityRequest = $this->facilityRequest();
        abort_unless($facilityRequest->exists && $tenant->verification_status === Tenant::SETUP, 404);

        if ($missing = $this->missing($facilityRequest)) {
            return back()->withErrors(['submit' => 'Upload these first: '.implode(', ', $missing).'.']);
        }

        // Claim the move atomically, so a double click sends one email.
        $moved = Tenant::query()->whereKey($tenant->getTenantKey())->where('verification_status', Tenant::SETUP)
            ->update(['verification_status' => Tenant::IN_REVIEW]);
        if ($moved === 0) {
            return back();
        }

        $facilityRequest->forceFill(['submitted_at' => now()])->save();
        OnboardingAudit::record($facilityRequest, 'submitted');
        $this->notifyReviewers($facilityRequest);

        return back()->with('success', 'Submitted. Our team will review your documents and email you.');
    }

    public function legalForm(Request $request): RedirectResponse
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);
        $data = $request->validate(['legal_form' => ['required', Rule::in(array_keys(DocumentTypes::LEGAL_FORMS))]]);

        $facilityRequest = $this->facilityRequest();
        abort_unless($facilityRequest->exists, 404);
        $facilityRequest->update(['legal_form' => $data['legal_form']]);

        return back()->with('success', 'Saved. Your document list is updated.');
    }

    public function store(Request $request, string $type): RedirectResponse
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);
        abort_unless(isset(DocumentTypes::TYPES[$type]), 404);
        $this->ensureNotInReview();

        $request->validate([
            'file' => ['required', 'file', 'max:'.DocumentTypes::MAX_KB, 'mimes:'.implode(',', DocumentTypes::MIMES)],
        ], [
            'file.mimes' => 'Upload a PDF, or a photo or scan (JPEG, PNG or HEIC).',
            'file.max' => 'The file is larger than 10 MB. Try a smaller scan or photo.',
        ]);

        $file = $request->file('file');
        $mime = (string) $file->getMimeType(); // sniffed from the content, not the name
        $extension = $file->guessExtension() ?: strtolower($file->getClientOriginalExtension());
        $tenantId = (string) tenant('id');

        $path = $file->storeAs("{$tenantId}/{$type}", Str::uuid().'.'.$extension, FacilityDocument::DISK);
        abort_unless($path, 500, 'The file could not be saved.');

        // A new upload replaces the current one for this slot.
        $old = FacilityDocument::query()->where('tenant_id', $tenantId)->where('type', $type)->first();
        $old?->deleteWithFile();

        $user = $request->user();
        $doc = FacilityDocument::create([
            'tenant_id' => $tenantId,
            'type' => $type,
            'path' => $path,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'mime' => $mime,
            'size' => (int) $file->getSize(),
            'sha256' => hash_file('sha256', $file->getRealPath()),
            'uploaded_by' => trim($user->first_name.' '.$user->last_name).' <'.$user->email.'>',
            'status' => FacilityDocument::UPLOADED,
        ]);

        // Read it in the background (phase 4): text, then the fields for its type.
        ExtractDocument::dispatch($doc->id);

        return back()->with('success', DocumentTypes::TYPES[$type]['label'].($old ? ' replaced.' : ' uploaded.'));
    }

    public function show(string $document): StreamedResponse
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);
        $doc = $this->ownDocument($document);

        return self::stream($doc);
    }

    public function destroy(string $document): RedirectResponse
    {
        $this->requirePermission(Permissions::MANAGE_SETTINGS);
        $this->ensureNotInReview();
        $doc = $this->ownDocument($document);
        $doc->deleteWithFile();

        return back()->with('success', 'Document removed.');
    }

    /** Serve a document privately (also used by the control plane). */
    public static function stream(FacilityDocument $doc): StreamedResponse
    {
        abort_unless(Storage::disk(FacilityDocument::DISK)->exists($doc->path), 404);

        $headers = [
            'Content-Type' => $doc->mime,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ];
        // Images get a locked-down policy. PDFs don't: a sandboxing CSP stops
        // the browser's own PDF viewer, and uploads are only PDFs and images.
        if ($doc->mime !== 'application/pdf') {
            $headers['Content-Security-Policy'] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";
        }

        return Storage::disk(FacilityDocument::DISK)->response($doc->path, $doc->original_name, $headers, 'inline');
    }

    /** While the team reviews the documents they stay as submitted. */
    private function ensureNotInReview(): void
    {
        if ($this->tenant()->inReview()) {
            abort(back()->with('info', 'Your documents are with our team. You can change them again if they ask for changes.'));
        }
    }

    /** Labels of required documents not uploaded yet, or rejected and not replaced. */
    private function missing(FacilityRequest $request): array
    {
        $ok = FacilityDocument::query()->where('tenant_id', tenant('id'))
            ->where('status', '!=', FacilityDocument::REJECTED)->pluck('type')->all();

        return array_values(array_map(
            fn ($type) => DocumentTypes::TYPES[$type]['label'] ?? $type,
            array_diff(DocumentTypes::requiredTypes($request), $ok),
        ));
    }

    /** The live tenant row, so a status change applies on the very next request. */
    private function tenant(): Tenant
    {
        return Tenant::query()->findOrFail(tenant('id'));
    }

    private function notifyReviewers(FacilityRequest $facilityRequest): void
    {
        $reviewers = CentralUser::query()->pluck('email')
            ->merge(config('tibu.onboarding_notify', []))
            ->unique()->values()->all();
        if ($reviewers === []) {
            return;
        }

        try {
            Mail::to($reviewers)->send(new DocumentsSubmitted($facilityRequest));
        } catch (Throwable $e) {
            Log::warning('Documents submitted email failed: '.$e->getMessage());
        }
    }

    private function ownDocument(string $id): FacilityDocument
    {
        return FacilityDocument::query()->where('tenant_id', tenant('id'))->findOrFail($id);
    }

    /** This facility's Get Started request (an empty one for facilities made by hand). */
    private function facilityRequest(): FacilityRequest
    {
        return FacilityRequest::query()->where('tenant_id', tenant('id'))->latest()->first()
            ?? new FacilityRequest;
    }
}
