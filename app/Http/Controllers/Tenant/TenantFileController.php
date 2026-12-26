<?php

declare(strict_types=1);

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Serves a facility's uploaded files from its own (tenant-scoped) public disk.
 *
 * FilesystemTenancyBootstrapper gives every facility a separate storage root,
 * so uploads can't be reached through the shared /storage symlink, and one
 * facility can never read another's files. Website imagery (blog, CMS,
 * insurance logos, the facility's logo and favicon) is public. Everything else
 * is for this facility's staff; a patient may open only their own photo and
 * the staff's.
 */
class TenantFileController extends Controller
{
    /** Top-level upload directories that are safe to serve publicly. */
    private const PUBLIC_DIRECTORIES = ['blogs', 'cms', 'insurances', 'branding'];

    public function __invoke(Request $request, string $path): Response
    {
        $path = ltrim($path, '/');

        if ($path === '' || str_contains($path, '..') || str_contains($path, "\0")) {
            abort(404);
        }

        $isPublic = in_array(explode('/', $path, 2)[0], self::PUBLIC_DIRECTORIES, true);

        // Private files: don't reveal whether they exist to anonymous users.
        if (! $isPublic && ! $request->user()) {
            abort(404);
        }

        if (! $isPublic && ! $this->mayOpen($request->user(), $path)) {
            abort(404);
        }

        $disk = Storage::disk('public');

        if (! $disk->exists($path)) {
            abort(404);
        }

        return $disk->response($path, null, [
            'Cache-Control' => $isPublic ? 'public, max-age=86400' : 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function mayOpen(User $user, string $path): bool
    {
        if ($user->role !== 'patient') {
            return true;
        }

        return User::query()
            ->where('profile_image', $path)
            ->where(fn ($query) => $query
                ->whereKey($user->getKey())
                ->orWhereHas('roleRelation', fn ($role) => $role->where('role_name', '!=', 'patient')))
            ->exists();
    }
}
