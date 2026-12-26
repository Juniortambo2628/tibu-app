<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\Onboarding\ChangesRequested;
use App\Mail\Onboarding\FacilityReady;
use App\Mail\Onboarding\FacilityVerified;
use App\Http\Controllers\DocumentController;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Models\Tenant;
use App\Notifications\FacilityNotice;
use App\Onboarding\Checks\PreVerification;
use App\Onboarding\DocumentTypes;
use App\Onboarding\WizardOptions as O;
use App\Services\FacilityProvisioner;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * The onboarding queue: requests from the public "Get Started" page, which a
 * superadmin approves (provisioning the facility, with the applicant as its
 * admin) or declines.
 */
class FacilityRequestController extends Controller
{
    /** Request statuses, plus "in_review": facilities whose documents are submitted and waiting. */
    private const FILTERS = [FacilityRequest::PENDING, self::IN_REVIEW, FacilityRequest::APPROVED, FacilityRequest::DECLINED, FacilityRequest::EXPIRED];

    private const IN_REVIEW = 'in_review';

    public function index(Request $request): Response
    {
        $status = in_array($request->query('status'), self::FILTERS, true)
            ? $request->query('status')
            : FacilityRequest::PENDING;

        $inReview = fn ($q) => $q->whereHas('tenant', fn ($t) => $t->where('verification_status', Tenant::IN_REVIEW));
        $waiting = in_array($status, [FacilityRequest::PENDING, self::IN_REVIEW], true);

        $requests = FacilityRequest::query()
            ->when($status === self::IN_REVIEW, $inReview, fn ($q) => $q->where('status', $status))
            // Oldest first while waiting (first come, first served); newest
            // first once handled.
            ->when($status === self::IN_REVIEW, fn ($q) => $q->orderBy('submitted_at'))
            ->orderBy('created_at', $waiting ? 'asc' : 'desc')
            ->paginate(25)
            ->withQueryString();

        $counts = FacilityRequest::query()
            ->selectRaw('status, COUNT(*) as n')->groupBy('status')->pluck('n', 'status');
        $counts[self::IN_REVIEW] = $inReview(FacilityRequest::query())->count();

        return Inertia::render('Control/Requests/Index', [
            'requests' => $requests->through(fn (FacilityRequest $r) => [
                'id' => $r->id,
                'facility_name' => $r->facility_name,
                'tier' => $r->tierLabel(),
                'contact_name' => $r->contact_name,
                'contact_email' => $r->contact_email,
                'county' => $r->county,
                'when' => (match ($status) {
                    FacilityRequest::PENDING => $r->created_at,
                    self::IN_REVIEW => $r->submitted_at,
                    FacilityRequest::EXPIRED => $r->updated_at,
                    default => $r->reviewed_at,
                })?->diffForHumans(),
            ]),
            'status' => $status,
            'counts' => collect(self::FILTERS)->mapWithKeys(fn ($s) => [$s => (int) ($counts[$s] ?? 0)]),
        ]);
    }

    public function show(FacilityRequest $facilityRequest): Response
    {
        $r = $facilityRequest->loadMissing('reviewer', 'tenant');

        return Inertia::render('Control/Requests/Show', [
            'request' => [
                'id' => $r->id,
                'status' => $r->status,
                'pending' => $r->isPending(),
                'facility_name' => $r->facility_name,
                'tier' => $r->tier,
                'tier_label' => $r->tierLabel(),
                'county' => $r->county,
                'contact_name' => $r->contact_name,
                'contact_role' => $r->contact_role,
                'contact_email' => $r->contact_email,
                'contact_phone' => $r->contact_phone,
                'message' => $r->message,
                // Get Started wizard answers (null on requests made before the wizard).
                'facility_type' => O::label(O::facilityTypes(), $r->facility_type),
                'ownership' => O::label(O::OWNERSHIP, $r->ownership),
                'level' => $r->level ? "Level {$r->level}" : null,
                'mfl_code' => $r->mfl_code,
                'services' => O::labels(O::SERVICES, $r->services),
                'size' => collect([
                    $r->staff_band ? O::label(O::STAFF, $r->staff_band).' staff' : null,
                    $r->beds_band ? O::label(O::BEDS, $r->beds_band).' beds' : null,
                    $r->daily_patients_band ? O::label(O::DAILY_PATIENTS, $r->daily_patients_band).' patients/day' : null,
                    $r->branches_band ? O::label(O::BRANCHES, $r->branches_band).' (branches)' : null,
                ])->filter()->implode(' · ') ?: null,
                'records' => $r->current_records
                    ? O::label(O::CURRENT_RECORDS, $r->current_records).($r->current_system_name ? " ({$r->current_system_name})" : '')
                    : null,
                'payers' => O::labels(O::PAYERS, $r->payers),
                'go_live' => O::label(O::GO_LIVE, $r->go_live),
                'received' => $r->created_at->format('j M Y, H:i').' ('.$r->created_at->diffForHumans().')',
                'reviewed' => $r->reviewed_at?->format('j M Y, H:i'),
                'reviewer' => $r->reviewer?->name,
                'review_note' => $r->review_note,
                'tenant_id' => $r->tenant_id,
                // Made from the wizard and waiting for verification (setup mode).
                'tenant_setup' => (bool) $r->tenant?->inSetup(),
                'in_review' => (bool) $r->tenant?->inReview(),
                'submitted' => $r->submitted_at?->format('j M Y, H:i'),
                // Phase 5 review state.
                'mfl_verified' => $r->mfl_verified_at !== null,
                'changes_note' => $r->changes_note,
                'changes_requested' => $r->changes_requested_at?->format('j M Y'),
                'verified' => $r->verified_at?->format('j M Y'),
                'email_verified' => $r->email_verified_at !== null,
                'self_serve' => $r->reviewed_at !== null && $r->reviewed_by === null,
            ],
            // Verification documents the facility has uploaded (phase 3; review is phase 5).
            'documents' => $r->tenant_id ? collect(DocumentTypes::checklist($r))->map(function (array $slot) use ($r) {
                $doc = FacilityDocument::query()->where('tenant_id', $r->tenant_id)->where('type', $slot['type'])->first();

                return [
                    'type' => $slot['type'],
                    'label' => $slot['label'],
                    'need' => $slot['need'],
                    'status' => $doc?->status,
                    'name' => $doc?->original_name,
                    'uploaded' => $doc?->updated_at->format('j M Y'),
                    'url' => $doc ? route('control.documents.show', $doc) : null,
                    'review_url' => $doc ? route('control.requests.documents.show', [$r, $doc]) : null,
                    // What phase 4 read from it, for the reviewer (phase 5 adds editing).
                    'fields' => $doc?->fields ? collect($doc->fields)->map(fn ($f, $name) => [
                        'name' => $name,
                        'value' => is_array($f['value']) ? json_encode($f['value']) : (string) (is_bool($f['value']) ? ($f['value'] ? 'yes' : 'no') : $f['value']),
                        'confidence' => $f['confidence'],
                    ])->values() : [],
                    'expires_on' => $doc?->expires_on?->format('j M Y'),
                    'reject_reason' => $doc?->reject_reason,
                    'note' => $doc?->extraction['error'] ?? (($doc?->extraction['manual'] ?? false) ? 'Manual entry: no confirmed layout for this document yet.' : null),
                    'read_by' => $doc?->extraction ? trim(($doc->extraction['source'] ?? '').' '.($doc->extraction['engine'] ?? '')) : null,
                ];
            })->values() : [],
            // Pre-verification cross-checks (phase 6), recomputed on every view.
            'checks' => $r->tenant_id ? PreVerification::for($r) : null,
            'audit' => OnboardingAudit::query()->with('user:id,name')->where('facility_request_id', $r->id)
                ->latest('id')->limit(30)->get()->map(fn (OnboardingAudit $a) => DocumentReviewController::auditRow($a)),
            'tiers' => FacilityRequest::TIERS,
            'kmhflUrl' => config('tibu.kmhfl_url'),
        ]);
    }

    /** The manual "MFL code verified on KMHFL" tick (there is no public KMHFL API). */
    public function mflVerified(Request $request, FacilityRequest $facilityRequest): RedirectResponse
    {
        $verified = $request->boolean('verified');
        $facilityRequest->forceFill(['mfl_verified_at' => $verified ? now() : null])->save();
        OnboardingAudit::record($facilityRequest, 'mfl_verified', ['new_value' => $verified ? 'yes' : 'no']);

        return back()->with('success', $verified ? 'MFL code marked as verified on KMHFL.' : 'MFL verification cleared.');
    }

    /** Send the facility what to fix; it sees the note and rejected documents on its checklist. */
    public function requestChanges(Request $request, FacilityRequest $facilityRequest): RedirectResponse
    {
        abort_unless($facilityRequest->tenant_id, 404);
        $data = $request->validate(['note' => ['required', 'string', 'max:2000']], ['note.required' => 'Tell the facility what to fix.']);

        $facilityRequest->forceFill(['changes_requested_at' => now(), 'changes_note' => $data['note'], 'submitted_at' => null])->save();
        // Back to setup, so the facility can replace documents and submit again.
        // (A verified facility asked about a renewal stays verified.)
        if ($facilityRequest->tenant?->inReview()) {
            $facilityRequest->tenant->update(['verification_status' => Tenant::SETUP]);
        }
        OnboardingAudit::record($facilityRequest, 'changes_requested', ['note' => $data['note']]);

        $rejected = FacilityDocument::query()->where('tenant_id', $facilityRequest->tenant_id)
            ->where('status', FacilityDocument::REJECTED)->get()
            ->map(fn ($d) => ['label' => DocumentTypes::TYPES[$d->type]['label'] ?? $d->type, 'reason' => (string) $d->reject_reason])->all();
        $this->mail($facilityRequest, new ChangesRequested($facilityRequest, $rejected, $this->facilityUrl($facilityRequest, 'setup/documents')));

        return back()->with('success', 'Changes requested. The facility has been emailed.');
    }

    /**
     * Verify the facility: every required document must be accepted. Unlocks
     * all features (tenant leaves setup mode) and tells the facility.
     */
    public function verifyFacility(FacilityRequest $facilityRequest): RedirectResponse
    {
        $tenant = $facilityRequest->tenant;
        abort_unless($tenant, 404);

        $accepted = FacilityDocument::query()->where('tenant_id', $tenant->getTenantKey())
            ->where('status', FacilityDocument::ACCEPTED)->pluck('type')->all();
        $missing = array_diff(DocumentTypes::requiredTypes($facilityRequest), $accepted);
        if ($missing !== []) {
            return back()->withErrors(['request' => 'Accept every required document first. Still open: '
                .implode(', ', array_map(fn ($t) => DocumentTypes::TYPES[$t]['label'] ?? $t, $missing)).'.']);
        }

        $tenant->update(['verification_status' => Tenant::VERIFIED]);
        $facilityRequest->forceFill(['verified_at' => now(), 'changes_requested_at' => null, 'changes_note' => null])->save();
        OnboardingAudit::record($facilityRequest, 'approved');
        $this->mail($facilityRequest, new FacilityVerified($facilityRequest, $this->facilityUrl($facilityRequest, 'login')));
        FacilityNotice::toAdmins($tenant, 'Your facility is verified',
            'Patient records, appointments, billing and your public pages are now open.', 'fa-circle-check');

        return back()->with('success', "{$facilityRequest->facility_name} is verified. Everything is open.");
    }

    private function facilityUrl(FacilityRequest $request, string $path): string
    {
        return rtrim((string) config('app.url'), '/')."/f/{$request->tenant_id}/{$path}";
    }

    private function mail(FacilityRequest $request, Mailable $mail): void
    {
        try {
            Mail::to($request->contact_email)->send($mail);
        } catch (Throwable $e) {
            Log::warning('Onboarding email failed: '.$e->getMessage());
        }
    }

    /** View an uploaded verification document (private, superadmins only). */
    public function document(FacilityDocument $document): StreamedResponse
    {
        return DocumentController::stream($document);
    }

    public function approve(Request $request, FacilityRequest $facilityRequest, FacilityProvisioner $provisioner): RedirectResponse
    {
        // The reviewer can correct the name and tier before provisioning.
        $data = $request->validate([
            'facility_name' => ['required', 'string', 'max:255'],
            'tier' => ['nullable', 'integer', Rule::in(array_keys(FacilityRequest::TIERS))],
        ]);

        // Claim the request atomically, so a double click or a second
        // superadmin can never provision the same facility twice.
        $claimed = FacilityRequest::query()
            ->whereKey($facilityRequest->getKey())
            ->where('status', FacilityRequest::PENDING)
            ->update([
                'status' => FacilityRequest::APPROVED,
                'reviewed_by' => $request->user('central')->getKey(),
                'reviewed_at' => now(),
            ]);

        if ($claimed === 0) {
            return redirect()->route('control.requests.show', $facilityRequest)
                ->withErrors(['request' => 'This request has already been handled.']);
        }

        try {
            $result = $provisioner->provision(
                name: $data['facility_name'],
                tier: isset($data['tier']) ? (int) $data['tier'] : null,
                seed: true,
                adminEmail: $facilityRequest->contact_email,
            );
        } catch (RuntimeException $e) {
            // Nothing was provisioned (e.g. the database pool is full): put the
            // request back in the queue.
            // (A query, not the model: the model still holds the pre-claim
            // state, so saving "pending" back through it would be a no-op.)
            FacilityRequest::query()->whereKey($facilityRequest->getKey())
                ->update(['status' => FacilityRequest::PENDING, 'reviewed_by' => null, 'reviewed_at' => null]);

            return redirect()->route('control.requests.show', $facilityRequest)
                ->withErrors(['request' => $e->getMessage()]);
        }

        $tenant = $result['tenant'];
        FacilityRequest::query()->whereKey($facilityRequest->getKey())
            ->update(['tenant_id' => $tenant->getTenantKey()]);

        try {
            Mail::to($facilityRequest->contact_email)->send(new FacilityReady($facilityRequest, $tenant));
        } catch (Throwable $e) {
            Log::warning('Facility ready email failed: '.$e->getMessage());
        }

        // Same one-time handover as manual provisioning: the admin password is
        // shown once to the superadmin, never emailed.
        return redirect()
            ->route('control.facilities.index')
            ->with('provisioned', [
                'name' => $tenant->name,
                'id' => $tenant->id,
                'database' => $tenant->database_name,
                'admin_password' => $result['admin_password'],
                'admin_login' => $facilityRequest->contact_email,
            ]);
    }

    public function decline(Request $request, FacilityRequest $facilityRequest): RedirectResponse
    {
        $data = $request->validate([
            'review_note' => ['required', 'string', 'max:2000'],
        ], ['review_note.required' => 'Add a short reason, for the record.']);

        $declined = FacilityRequest::query()
            ->whereKey($facilityRequest->getKey())
            ->where('status', FacilityRequest::PENDING)
            ->update([
                'status' => FacilityRequest::DECLINED,
                'review_note' => $data['review_note'],
                'reviewed_by' => $request->user('central')->getKey(),
                'reviewed_at' => now(),
            ]);

        if ($declined === 0) {
            return redirect()->route('control.requests.show', $facilityRequest)
                ->withErrors(['request' => 'This request has already been handled.']);
        }

        return redirect()->route('control.requests.index')
            ->with('success', "Request from '{$facilityRequest->facility_name}' declined.");
    }
}
