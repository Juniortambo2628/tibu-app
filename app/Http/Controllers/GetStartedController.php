<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Mail\Onboarding\NewRequestForReview;
use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Onboarding\EmailCodes;
use App\Onboarding\WizardOptions as O;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Arr;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

/**
 * The public "Get Started" wizard on the central domain. A facility answers
 * five short steps; each step is validated and kept in the session, so Back
 * and reloads never lose answers. The last step creates the request in the
 * control-plane queue and emails the applicant a code to confirm their email
 * (GetStartedAccountController takes it from there).
 */
class GetStartedController extends Controller
{
    /** Step key => heading, in order. The last step submits the request. */
    public const STEPS = [
        'facility' => 'Your facility',
        'services' => 'Services',
        'size' => 'Size',
        'today' => 'How you work today',
        'you' => 'About you',
    ];

    private const SESSION = 'get_started';

    public function show(Request $request, ?string $step = null): Response|RedirectResponse
    {
        $step ??= array_key_first(self::STEPS);
        abort_unless(isset(self::STEPS[$step]), 404);

        // Steps open in order: jump back freely, never ahead of the first unanswered one.
        $firstOpen = $this->firstOpenStep($request);
        if ($this->index($step) > $this->index($firstOpen)) {
            return redirect()->route('get-started.step', $firstOpen);
        }

        return Inertia::render('Central/GetStarted', [
            'seo' => [
                'title' => 'Get started',
                'description' => 'Bring your hospital, clinic or health centre onto Tibu.',
                // Only the first step is a page to find; the others are steps of a form.
                'index' => $step === array_key_first(self::STEPS) && ! $request->route('step'),
            ],
            'step' => $step,
            'steps' => self::STEPS,
            'index' => $this->index($step),
            // Answers kept in the session, then the input sent back after a
            // validation error or a matched facility type.
            'answers' => [...$this->answers($request), ...Arr::except($request->session()->getOldInput(), ['_token', 'website'])],
            'options' => O::forDisplay(config('tibu.counties')),
            'typeMatched' => $request->session()->get('type_matched'),
            'typeUnmatched' => $request->session()->get('type_unmatched'),
        ]);
    }

    /** Validate one step, keep its answers, and move on. */
    public function saveStep(Request $request, string $step): RedirectResponse
    {
        abort_unless(isset(self::STEPS[$step]) && $step !== 'you', 404);

        $input = $this->prepare($request->all());

        // "Can't find your type?": a typed name like "Medical centre" is matched
        // to its Form XIII type and shown back for the user to confirm.
        if ($step === 'facility' && filled($input['type_hint'] ?? null)
            && ($request->boolean('match_type') || blank($input['facility_type'] ?? null))) {
            $matched = O::matchType($input['type_hint']);
            $this->remember($request, collect($input)->only(array_keys($this->rules('facility')))->all(), done: false);

            return redirect()->route('get-started.step', 'facility')->withInput(['facility_type' => $matched] + $input)
                ->with($matched ? 'type_matched' : 'type_unmatched', $input['type_hint']);
        }

        $data = Validator::make($input, $this->rules($step), $this->messages(), $this->attributes())
            ->validateWithBag('default');

        $this->remember($request, $data, done: $step);

        $next = array_keys(self::STEPS)[$this->index($step) + 1];

        return redirect()->route('get-started.step', $next);
    }

    /** The last step: validate everything and create the request. */
    public function store(Request $request, EmailCodes $codes): RedirectResponse
    {
        // Honeypot: real people never see or fill this field. Bots that do get
        // the normal thank-you page and nothing is stored or sent.
        if (filled($request->input('website'))) {
            return redirect()->route('get-started.thanks');
        }

        $input = $this->prepare([...$this->answers($request), ...$request->except('website')]);

        $validator = Validator::make($input, $this->rules(), $this->messages(), $this->attributes());
        if ($validator->fails()) {
            // Send the visitor to the first step with a problem.
            $failed = collect(array_keys(self::STEPS))
                ->first(fn ($s) => array_intersect_key($validator->errors()->messages(), $this->rules($s)) !== []);

            return redirect()->route('get-started.step', $failed ?? 'you')->withErrors($validator)->withInput();
        }
        $data = $validator->validated();

        // A second submission for the same facility and email while the first
        // is still waiting is the same request, not a new one.
        $existing = FacilityRequest::query()->pending()
            ->where('contact_email', $data['contact_email'])
            ->whereRaw('LOWER(facility_name) = ?', [mb_strtolower($data['facility_name'])])
            ->first();

        if ($existing) {
            $facilityRequest = $existing;
        } else {
            $facilityRequest = FacilityRequest::create([
                ...collect($data)->except(['consent', 'mfl_unknown', 'level_digit', 'level_suffix'])->all(),
                'level' => $data['level_digit'].($data['level_suffix'] ?? ''),
                'tier' => O::tierForLevel($data['level_digit']),
                'contact_role' => O::label(O::ROLES, $data['contact_role'] ?? null),
                'consented_at' => now(),
                'source_ip' => $request->ip(),
            ]);

            $this->notifyReviewers($facilityRequest);
        }

        $request->session()->forget(self::SESSION);

        // Next: confirm the email with a code, choose a password, and the
        // facility's workspace is created in setup mode (GetStartedAccountController).
        $codes->send($facilityRequest);
        $request->session()->put(GetStartedAccountController::SESSION, $facilityRequest->getKey());

        return redirect()->route('get-started.verify');
    }

    public function thanks(): Response
    {
        return Inertia::render('Central/GetStartedNotice', [
            'seo' => ['title' => 'Request received', 'index' => false],
            'notice' => 'thanks',
        ]);
    }

    /** Validation rules for one step, or for the whole wizard. */
    private function rules(?string $step = null): array
    {
        $rules = [
            'facility' => [
                'facility_name' => ['required', 'string', 'max:255'],
                'facility_type' => ['required', Rule::in(array_keys(O::facilityTypes()))],
                'ownership' => ['required', Rule::in(array_keys(O::OWNERSHIP))],
                'level_digit' => ['required', Rule::in(array_keys(O::LEVELS))],
                'level_suffix' => ['nullable', Rule::in(['A', 'B'])],
                'county' => ['required', 'string', Rule::in(config('tibu.counties'))],
                'mfl_unknown' => ['nullable', 'boolean'],
                'mfl_code' => ['nullable', 'regex:/^\d{5,6}$/'],
            ],
            'services' => [
                'services' => ['required', 'array', 'min:1'],
                'services.*' => [Rule::in(array_keys(O::SERVICES))],
            ],
            'size' => [
                'staff_band' => ['required', Rule::in(array_keys(O::STAFF))],
                'beds_band' => ['required', Rule::in(array_keys(O::BEDS))],
                'daily_patients_band' => ['required', Rule::in(array_keys(O::DAILY_PATIENTS))],
                'branches_band' => ['required', Rule::in(array_keys(O::BRANCHES))],
            ],
            'today' => [
                'current_records' => ['required', Rule::in(array_keys(O::CURRENT_RECORDS))],
                'current_system_name' => ['nullable', 'required_if:current_records,other_system', 'string', 'max:120'],
                'payers' => ['required', 'array', 'min:1'],
                'payers.*' => [Rule::in(array_keys(O::PAYERS))],
                'go_live' => ['required', Rule::in(array_keys(O::GO_LIVE))],
            ],
            'you' => [
                'contact_name' => ['required', 'string', 'max:255'],
                'contact_role' => ['required', Rule::in(array_keys(O::ROLES))],
                'contact_email' => ['required', 'email', 'max:255'],
                'contact_phone' => ['required', 'string', 'max:32', 'regex:/^\+?[0-9 ()-]{7,}$/'],
                'consent' => ['accepted'],
            ],
        ];

        return $step ? $rules[$step] : array_merge(...array_values($rules));
    }

    private function messages(): array
    {
        return [
            'contact_phone.regex' => 'Enter a phone number, e.g. +254 712 345 678.',
            'mfl_code.regex' => 'An MFL code is 5 or 6 digits. Tick "I don\'t know" if you don\'t have it.',
            'consent.accepted' => 'Please agree so we can set up your facility.',
            'services.required' => 'Choose at least one service.',
            'payers.required' => 'Choose at least one way patients pay.',
            'facility_type.required' => 'Choose the closest type, or type what you call it below.',
            'current_system_name.required_if' => 'Tell us which system you use.',
        ];
    }

    private function attributes(): array
    {
        return [
            'facility_type' => 'type of facility',
            'level_digit' => 'level',
            'mfl_code' => 'MFL code',
            'staff_band' => 'number of staff',
            'beds_band' => 'number of beds',
            'daily_patients_band' => 'patients per day',
            'branches_band' => 'number of branches',
            'current_records' => 'how you keep records',
            'go_live' => 'when you want to start',
            'contact_name' => 'your name',
            'contact_role' => 'your role',
            'contact_email' => 'work email',
            'contact_phone' => 'phone number',
        ];
    }

    /** Normalise input before validation (trim the MFL code, drop it when unknown). */
    private function prepare(array $input): array
    {
        if (isset($input['mfl_code'])) {
            $input['mfl_code'] = preg_replace('/\s+/', '', (string) $input['mfl_code']) ?: null;
        }
        if (! empty($input['mfl_unknown'])) {
            $input['mfl_code'] = null;
        }
        if (($input['current_records'] ?? null) !== 'other_system') {
            $input['current_system_name'] = null;
        }

        return $input;
    }

    private function answers(Request $request): array
    {
        return $request->session()->get(self::SESSION.'.answers', []);
    }

    private function remember(Request $request, array $data, string|false $done): void
    {
        $request->session()->put(self::SESSION.'.answers', [...$this->answers($request), ...$data]);
        if ($done) {
            $request->session()->put(self::SESSION.'.done', array_values(array_unique([
                ...$request->session()->get(self::SESSION.'.done', []), $done,
            ])));
        }
    }

    private function firstOpenStep(Request $request): string
    {
        $done = $request->session()->get(self::SESSION.'.done', []);

        return collect(array_keys(self::STEPS))->first(fn ($s) => ! in_array($s, $done, true)) ?? 'you';
    }

    private function index(string $step): int
    {
        return (int) array_search($step, array_keys(self::STEPS), true);
    }

    /**
     * Tell the superadmins. Mail failures never lose the request: it is
     * already in the queue.
     */
    private function notifyReviewers(FacilityRequest $facilityRequest): void
    {
        $reviewers = CentralUser::query()->pluck('email')
            ->merge(config('tibu.onboarding_notify', []))
            ->unique()->values()->all();

        if ($reviewers === []) {
            return;
        }

        try {
            Mail::to($reviewers)->send(new NewRequestForReview($facilityRequest));
        } catch (Throwable $e) {
            Log::warning('Onboarding review email failed: '.$e->getMessage());
        }
    }
}
