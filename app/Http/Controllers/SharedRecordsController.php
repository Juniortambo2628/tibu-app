<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Interop\ExchangeException;
use App\Interop\NationalId;
use App\Interop\RecordExchange;
use App\Models\Patient;
use App\Models\RecordAccessGrant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Records from other facilities" for a patient: request the patient's
 * consent by SMS code, then view their clinical summary from every other
 * Tibu facility that holds a record, read-only and for a limited time.
 */
class SharedRecordsController extends Controller
{
    /** Clinical roles that may see another facility's clinical summary. */
    private const CLINICAL_ROLES = ['doctor', 'nurse', 'admin'];

    public function __construct(private readonly RecordExchange $exchange) {}

    public function show(Request $request, int $id): Response
    {
        $this->authorizeClinician($request);
        $patient = Patient::with('user')->findOrFail($id);
        $grant = $this->exchange->currentGrant($patient);

        $summaries = [];
        $error = null;
        if ($grant?->isActive()) {
            try {
                $summaries = $this->exchange->summaries($grant, $patient, $request->user());
            } catch (ExchangeException $e) {
                $error = $e->getMessage();
            }
        }

        $nationalId = $patient->nationalId();

        return Inertia::render('Patients/SharedRecords', [
            'patient' => [
                'patient_id' => $patient->getKey(),
                'name' => trim(($patient->user?->first_name ?? '').' '.($patient->user?->last_name ?? '')),
                'patient_number' => $patient->patient_number,
                'has_national_id' => (bool) $nationalId,
                'national_id_label' => $nationalId ? NationalId::TYPES[$nationalId->type].' '.$nationalId->masked() : null,
                'has_dob' => (bool) ($patient->date_of_birth ?? $patient->user?->date_of_birth),
            ],
            'grant' => $grant ? [
                'status' => $grant->isActive() ? 'active' : 'awaiting_code',
                'purpose' => $grant->purpose,
                'requested_by' => $grant->requested_by_name,
                'code_expires_at' => $grant->code_expires_at?->toIso8601String(),
                'expires_at' => $grant->expires_at?->toIso8601String(),
                'phones' => session('consent_phones', []),
            ] : null,
            'summaries' => $summaries,
            'error' => $error,
            // Success messages arrive as the layout's toast; informational
            // results ("no other facility has records") stay on the page.
            'notice' => session('info'),
            'config' => [
                'access_hours' => (int) config('tibu.interop.access_hours'),
                'code_minutes' => (int) config('tibu.interop.code_ttl_minutes'),
            ],
        ]);
    }

    public function requestConsent(Request $request, int $id): RedirectResponse
    {
        $this->authorizeClinician($request);
        $patient = Patient::with('user')->findOrFail($id);
        $data = $request->validate(['purpose' => ['required', 'string', 'max:255']], [
            'purpose.required' => 'Say why you need the records, e.g. "Continuing antenatal care".',
        ]);

        // At most a few codes per patient per hour from this facility.
        $key = 'consent:'.tenant('id').':'.$patient->getKey();
        if (RateLimiter::tooManyAttempts($key, 3)) {
            return back()->withErrors(['purpose' => 'Too many codes sent for this patient. Try again in '.ceil(RateLimiter::availableIn($key) / 60).' minutes.']);
        }

        try {
            $result = $this->exchange->requestConsent($patient, $request->user(), $data['purpose']);
        } catch (ExchangeException $e) {
            return back()->withErrors(['purpose' => $e->getMessage()]);
        }

        if (! $result['grant']) {
            return back()->with('info', 'No other Tibu facility has records for this patient.');
        }

        RateLimiter::hit($key, 3600);

        return back()
            ->with('consent_phones', $result['phones'])
            ->with('success', 'Code sent to the patient’s phone ('.implode(', ', $result['phones']).'). Ask them to read it out.');
    }

    public function verify(Request $request, int $id): RedirectResponse
    {
        $this->authorizeClinician($request);
        $patient = Patient::findOrFail($id);
        $data = $request->validate(['code' => ['required', 'digits:6']], ['code.digits' => 'Enter the 6-digit code from the patient’s SMS.']);

        $grant = $this->pendingGrant($patient);

        try {
            $ok = $this->exchange->verifyCode($grant, $data['code']);
        } catch (ExchangeException $e) {
            return back()->withErrors(['code' => $e->getMessage()]);
        }

        return $ok
            ? back()->with('success', 'Consent confirmed. Records from other facilities are shown below.')
            : back()->withErrors(['code' => 'That code is not right. Check it with the patient.'])->with('consent_phones', session('consent_phones', []));
    }

    public function revoke(Request $request, int $id): RedirectResponse
    {
        $this->authorizeClinician($request);
        $patient = Patient::findOrFail($id);

        if ($grant = $this->exchange->currentGrant($patient)) {
            $this->exchange->revoke($grant);
        }

        return back()->with('success', 'Access to records from other facilities has ended.');
    }

    private function pendingGrant(Patient $patient): RecordAccessGrant
    {
        $grant = $this->exchange->currentGrant($patient);

        if (! $grant || ! $grant->isAwaitingCode()) {
            abort(redirect()->back()->withErrors(['code' => 'There is no code waiting. Send a new one.']));
        }

        return $grant;
    }

    private function authorizeClinician(Request $request): void
    {
        abort_unless(in_array($request->user()?->role, self::CLINICAL_ROLES, true), 403, 'Only clinicians can view records from other facilities.');
    }
}
