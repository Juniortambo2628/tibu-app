<?php

namespace App\Providers;

use App\Interop\Sms\AfricasTalkingSmsSender;
use App\Interop\Sms\LogSmsSender;
use App\Interop\Sms\SmsSender;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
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

        // Public onboarding form: a handful of requests per visitor per hour.
        RateLimiter::for('get-started', fn (Request $request) => Limit::perHour(5)->by($request->ip()));
        RateLimiter::for('get-started-steps', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));
        // Sending codes and creating the workspace (the code itself allows 5 tries).
        RateLimiter::for('get-started-account', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        Gate::before(function ($user, $ability) {
            if ($user instanceof User && $user->role === 'admin') {
                return true;
            }

            return null;
        });
    }
}
