<?php

namespace App\Http\Middleware;

use App\Models\CentralUser;
use App\Models\FacilityRequest;
use App\Models\Message;
use App\Models\User;
use App\Support\FacilityBranding;
use App\Support\FacilityWebsite;
use App\Support\SitePages;
use App\Support\TibuBrand;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Website pages (App\Support\SitePages) have their own template and
     * stylesheet: the OKJT kit's @okjt/site, without Bootstrap.
     */
    public function rootView(Request $request): string
    {
        return SitePages::rootView($request);
    }

    /**
     * Determine the current asset version. It names the root view too, so a
     * visit between a website page and a dashboard page is a full page load.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request).':'.SitePages::rootView($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        // Only a facility's clinical user has permissions, notifications and
        // messages; a control-plane superadmin (CentralUser) never does.
        $user = $request->user() instanceof User ? $request->user() : null;

        return [
            ...parent::share($request),
            // The official Tibu name, colour and logo files (App\Support\TibuBrand).
            'brand' => TibuBrand::toArray(),
            // Control plane: the signed-in superadmin and how many onboarding
            // requests are waiting (null everywhere else).
            'control' => fn () => $request->user('central') instanceof CentralUser && $request->routeIs('control.*')
                ? [
                    'user' => $request->user('central')->only('name', 'email'),
                    'pending_requests' => FacilityRequest::query()->pending()->count(),
                ]
                : null,
            // The current facility's name, logo, contact and payment details
            // (null on platform pages). See App\Support\FacilityBranding.
            // `setup` is true while the facility waits for verification
            // (Onboarding v2 setup mode: clinical features are locked).
            'facility' => fn () => tenancy()->initialized
                ? [...FacilityBranding::toArray(), 'setup' => tenant()->inSetup()]
                : null,
            // A facility's website pages: its CMS settings and services
            // (App\Support\FacilityWebsite).
            'website' => fn () => tenancy()->initialized && SitePages::matches($request)
                ? FacilityWebsite::toArray()
                : null,
            // One-time messages from redirects (->with('success', ...)): the
            // layout shows success/error as toasts; new_api_token is revealed
            // once on the API tokens page.
            'flash' => fn () => array_filter([
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
                'info' => $request->session()->get('info'),
                'new_api_token' => $request->session()->get('new_api_token'),
            ], fn ($value) => filled($value)),
            'auth' => [
                'user' => $user,
                'permissions' => $user
                    ? $user->getAllPermissions()->pluck('name')->values()->all()
                    : [],
                'roles' => $user
                    ? $user->getRoleNames()->values()->all()
                    : [],
                'unread_notifications_count' => $user ? $user->unreadNotifications()->count() : 0,
                // Recent notifications for dropdown preview (both read & unread, most recent first)
                'notifications' => $user ? $user->notifications()->latest()->limit(5)->get()->map(function ($n) {
                    return [
                        'id' => $n->id,
                        'data' => $n->data,
                        'message' => $n->data['message'] ?? $n->data['title'] ?? 'New notification',
                        'type' => $n->data['type'] ?? $n->data['module'] ?? 'info',
                        'created_at_human' => $n->created_at->diffForHumans(),
                        'read_at' => $n->read_at,
                    ];
                }) : [],
                'module_notifications' => $user ? $user->unreadNotifications->groupBy(function ($n) {
                    return $n->data['module'] ?? 'general';
                })->map->count() : [],
                'unread_messages_count' => $user ? Message::where('receiver_id', $user->user_id)->whereNull('read_at')->count() : 0,
                // Recent messages for dropdown preview (both read & unread, most recent first)
                'recent_messages' => $user ? Message::with('sender')
                    ->where('receiver_id', $user->user_id)
                    ->orderBy('created_at', 'desc')
                    ->limit(5)
                    ->get()
                    ->map(function ($m) {
                        return [
                            'message_id' => $m->message_id ?? $m->id,
                            'message_text' => Str::limit($m->content, 80),
                            'sender_name' => $m->sender ? trim($m->sender->first_name.' '.$m->sender->last_name) : 'System',
                            'sender_avatar' => $m->sender?->profile_image,
                            'created_at_human' => $m->created_at->diffForHumans(),
                            'read_at' => $m->read_at,
                        ];
                    }) : [],
            ],
        ];
    }
}
