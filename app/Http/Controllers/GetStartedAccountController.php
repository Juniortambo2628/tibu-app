<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Mail\Onboarding\FacilityReady;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use App\Onboarding\EmailCodes;
use App\Onboarding\PublicSiteDefaults;
use App\Services\FacilityProvisioner;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Throwable;

/**
 * After the Get Started wizard (Onboarding v2, phase 2): the applicant
 * confirms their email with a code and chooses a password, and their
 * facility's workspace is created straight away in setup mode, with them as
 * its admin. Clinical features stay locked until OKJTech verifies the
 * facility (EnsureFacilityVerified).
 *
 * The request being worked on is kept in the session, so only the browser
 * that sent it can confirm it.
 */
class GetStartedAccountController extends Controller
{
    public const SESSION = 'get_started_request';

    private const READY = 'get_started_ready';

    public function __construct(private readonly EmailCodes $codes) {}

    public function showVerify(Request $request): Response|RedirectResponse
    {
        $facilityRequest = $this->current($request);
        if (! $facilityRequest) {
            return redirect()->route('get-started');
        }
        if ($facilityRequest->email_verified_at) {
            return redirect()->route('get-started.password');
        }

        return Inertia::render('Central/GetStartedNotice', [
            'seo' => ['title' => 'Confirm your email', 'index' => false],
            'notice' => 'verify',
            'facilityRequest' => $facilityRequest->only('facility_name', 'contact_email'),
            'canResend' => $this->codes->canResend($facilityRequest),
            'codeSent' => (bool) $request->session()->get('code_sent'),
            'codeMinutes' => EmailCodes::TTL_MINUTES,
        ]);
    }

    public function verify(Request $request): RedirectResponse
    {
        $facilityRequest = $this->current($request);
        if (! $facilityRequest) {
            return redirect()->route('get-started');
        }

        $data = $request->validate(
            ['code' => ['required', 'regex:/^\s*\d{3}\s?\d{3}\s*$/']],
            ['code.required' => 'Enter the 6-digit code from the email.', 'code.regex' => 'The code is 6 digits.'],
        );

        $refused = $this->codes->verify($facilityRequest, preg_replace('/\s+/', '', $data['code']));
        if ($refused) {
            return back()->withErrors(['code' => match ($refused) {
                'expired' => 'That code has expired. Send a new one below.',
                'attempts' => 'Too many wrong codes. Send a new one below.',
                default => 'That code isn\'t right. Check the email and try again.',
            }]);
        }

        return redirect()->route('get-started.password');
    }

    public function resend(Request $request): RedirectResponse
    {
        $facilityRequest = $this->current($request);
        if (! $facilityRequest) {
            return redirect()->route('get-started');
        }

        if ($this->codes->canResend($facilityRequest)) {
            $this->codes->send($facilityRequest);
        }

        return redirect()->route('get-started.verify')->with('code_sent', true);
    }

    public function showPassword(Request $request): Response|RedirectResponse
    {
        $facilityRequest = $this->current($request);
        if (! $facilityRequest?->email_verified_at) {
            return redirect()->route($facilityRequest ? 'get-started.verify' : 'get-started');
        }

        return Inertia::render('Central/GetStartedNotice', [
            'seo' => ['title' => 'Choose a password', 'index' => false],
            'notice' => 'password',
            'facilityRequest' => $facilityRequest->only('facility_name', 'contact_email'),
        ]);
    }

    /** Choose a password; the facility is created with the applicant as admin. */
    public function createFacility(Request $request, FacilityProvisioner $provisioner, PublicSiteDefaults $defaults): RedirectResponse
    {
        $facilityRequest = $this->current($request);
        if (! $facilityRequest?->email_verified_at) {
            return redirect()->route($facilityRequest ? 'get-started.verify' : 'get-started');
        }

        $data = $request->validate(['password' => ['required', 'confirmed', Password::defaults()]]);

        // Claim the request atomically, so a double submit (or a superadmin
        // approving it at the same moment) never makes two facilities.
        $claimed = FacilityRequest::query()
            ->whereKey($facilityRequest->getKey())
            ->where('status', FacilityRequest::PENDING)
            ->update(['status' => FacilityRequest::APPROVED, 'reviewed_at' => now()]);

        if ($claimed === 0) {
            return back()->withErrors(['password' => 'This request has already been set up. Check your email for the sign-in link.']);
        }

        try {
            $result = $provisioner->provision(
                name: $facilityRequest->facility_name,
                tier: $facilityRequest->tier,
                seed: true,
                adminEmail: $facilityRequest->contact_email,
                adminPassword: $data['password'],
                verificationStatus: Tenant::SETUP,
            );
        } catch (RuntimeException $e) {
            // Nothing was provisioned: put the request back for the team.
            FacilityRequest::query()->whereKey($facilityRequest->getKey())
                ->update(['status' => FacilityRequest::PENDING, 'reviewed_at' => null]);
            Log::error('Self-serve provisioning failed: '.$e->getMessage());

            return back()->withErrors(['password' => 'We couldn\'t create your workspace just now. Our team has your request and will contact you.']);
        }

        $tenant = $result['tenant'];
        FacilityRequest::query()->whereKey($facilityRequest->getKey())->update(['tenant_id' => $tenant->getTenantKey()]);

        // Start the public pages from the wizard answers. A failure here only
        // costs the defaults: the facility can fill them in itself.
        try {
            $defaults->applyTo($tenant, $facilityRequest);
        } catch (Throwable $e) {
            Log::warning('Public site defaults failed: '.$e->getMessage());
        }

        try {
            Mail::to($facilityRequest->contact_email)->send(new FacilityReady($facilityRequest, $tenant));
        } catch (Throwable $e) {
            Log::warning('Facility ready email failed: '.$e->getMessage());
        }

        $request->session()->forget(self::SESSION);
        $request->session()->put(self::READY, $tenant->getTenantKey());

        return redirect()->route('get-started.ready');
    }

    public function ready(Request $request): Response|RedirectResponse
    {
        $tenant = Tenant::find($request->session()->get(self::READY));
        if (! $tenant) {
            return redirect()->route('get-started');
        }

        return Inertia::render('Central/GetStartedNotice', [
            'seo' => ['title' => 'Your workspace is ready', 'index' => false],
            'notice' => 'ready',
            'tenant' => ['name' => $tenant->name],
            'loginUrl' => url("/f/{$tenant->getTenantKey()}/login"),
        ]);
    }

    private function current(Request $request): ?FacilityRequest
    {
        $id = $request->session()->get(self::SESSION);

        return $id ? FacilityRequest::query()->pending()->find($id) : null;
    }
}
