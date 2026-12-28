<?php

namespace App\Providers;

use App\Interop\Sms\AfricasTalkingSmsSender;
use App\Interop\Sms\LogSmsSender;
use App\Interop\Sms\SmsSender;
use App\Models\Activity;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Login;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Events\MigrationsEnded;
use Illuminate\Database\Events\MigrationsStarted;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // SMS for patient consent codes (config/tibu.php → sms).
        $this->app->singleton(SmsSender::class, function () {
            $config = config('tibu.sms');

            return match ($config['driver']) {
                'africastalking' => new AfricasTalkingSmsSender(
                    (string) $config['africastalking']['username'],
                    (string) $config['africastalking']['api_key'],
                    $config['africastalking']['from'] ?: null,
                ),
                default => new LogSmsSender,
            };
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Schema::defaultStringLength(191);
        Vite::prefetch(event: 'hover');
        // So Inertia receives the same shape as raw models (no top-level "data" wrapper)
        JsonResource::withoutWrapping();

        // A date sent to a page keeps the clinic's day: in UTC, midnight in
        // Nairobi is the day before.
        $clinicTime = fn (\DateTimeInterface $date) => $date->format(\DateTimeInterface::ATOM);
        Carbon::serializeUsing($clinicTime);
        CarbonImmutable::serializeUsing($clinicTime);

        // Public onboarding form: a handful of requests per visitor per hour.
        RateLimiter::for('get-started', fn (Request $request) => Limit::perHour(5)->by($request->ip()));
        RateLimiter::for('get-started-steps', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));
        // Sending codes and creating the workspace (the code itself allows 5 tries).
        RateLimiter::for('get-started-account', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        // Setting up a database is nobody's doing, and an old migration runs
        // before the audit log has its newer columns.
        Event::listen(fn (MigrationsStarted $event) => activity()->disableLogging());
        Event::listen(fn (MigrationsEnded $event) => activity()->enableLogging());

        Event::listen(function (Login $event) {
            if (tenancy()->initialized && $event->user instanceof User) {
                activity()->causedBy($event->user)->event(Activity::SIGNED_IN)->log('Signed in');
            }
        });

        Gate::before(function ($user, $ability) {
            if ($user instanceof User && $user->role === 'admin') {
                return true;
            }

            return null;
        });
    }
}
