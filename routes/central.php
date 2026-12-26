<?php

declare(strict_types=1);

use App\Http\Controllers\GetStartedAccountController;
use App\Http\Controllers\GetStartedController;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Central (platform) web routes
|--------------------------------------------------------------------------
|
| Served on the central domain. Each facility's app lives under /f/{tenant}
| (routes/tenant.php) and the superadmin control plane under /control
| (routes/admin.php). Facilities ask to join through the public "Get Started"
| funnel; requests land in the control-plane queue.
|
*/

Route::get('/', function () {
    return Inertia::render('Central/Home', [
        'seo' => ['title' => 'Hospital management for every facility', 'description' => 'Patient records, appointments, lab, pharmacy, billing and telehealth, run by each hospital, clinic and health centre on its own secure system.'],
        'tiers' => FacilityRequest::TIERS,
        'interop' => [
            'code_ttl_minutes' => config('tibu.interop.code_ttl_minutes'),
            'access_hours' => config('tibu.interop.access_hours'),
        ],
    ]);
})->name('central.home');

// Staff land here on the shared domain and jump to their facility's sign-in.
Route::get('/go', function (Request $request) {
    $slug = trim((string) $request->query('facility', ''));

    if ($slug === '' || ! Tenant::query()->whereKey($slug)->exists()) {
        return redirect()->to(route('central.home').'#sign-in')
            ->withInput()
            ->withErrors(['facility' => 'We could not find a facility with that address.']);
    }

    return redirect()->to("/f/{$slug}/login");
})->name('central.go');

// Public onboarding funnel: a facility asks to join; a superadmin reviews it.
Route::get('/get-started', [GetStartedController::class, 'show'])->name('get-started');
Route::post('/get-started', [GetStartedController::class, 'store'])
    ->middleware('throttle:get-started')
    ->name('get-started.store');
Route::get('/get-started/thanks', [GetStartedController::class, 'thanks'])->name('get-started.thanks');
// Then: confirm the email with a code, choose a password, and the facility is
// created in setup mode (see GetStartedAccountController).
Route::controller(GetStartedAccountController::class)->prefix('get-started')->name('get-started.')->group(function () {
    Route::get('verify', 'showVerify')->name('verify');
    Route::post('verify', 'verify')->middleware('throttle:get-started-steps')->name('verify.check');
    Route::post('verify/resend', 'resend')->middleware('throttle:get-started-account')->name('verify.resend');
    Route::get('password', 'showPassword')->name('password');
    Route::post('password', 'createFacility')->middleware('throttle:get-started-account')->name('password.save');
    Route::get('ready', 'ready')->name('ready');
});
// Wizard steps: each one is validated and kept in the session (see GetStartedController::STEPS).
Route::get('/get-started/{step}', [GetStartedController::class, 'show'])
    ->whereIn('step', ['facility', 'services', 'size', 'today', 'you'])
    ->name('get-started.step');
Route::post('/get-started/{step}', [GetStartedController::class, 'saveStep'])
    ->whereIn('step', ['facility', 'services', 'size', 'today'])
    ->middleware('throttle:get-started-steps')
    ->name('get-started.save');
