<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FacilityRequest;
use App\Models\Tenant;
use App\Services\FacilityProvisioner;
use App\Services\TenantDatabasePool;
use App\Support\BackupStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * Manage facilities (tenants) from the control plane: list, provision,
 * suspend/activate, and offboard. Operates only on the central database and
 * never reads any facility's clinical (PHI) data.
 */
class FacilityController extends Controller
{
    public function index(TenantDatabasePool $pool): Response
    {
        $facilities = Tenant::query()->orderBy('name')->get();

        $stats = [
            'total' => $facilities->count(),
            'active' => $facilities->where('status', 'active')->count(),
            'suspended' => $facilities->where('status', 'suspended')->count(),
            'pool_enabled' => $pool->enabled(),
            'pool_total' => count($pool->all()),
            'pool_free' => count($pool->available()),
        ];

        return Inertia::render('Control/Facilities/Index', [
            'facilities' => $facilities->map(fn (Tenant $f) => [
                'id' => $f->id,
                'name' => $f->name,
                'tier' => FacilityRequest::TIERS[$f->tier] ?? null,
                'status' => $f->status,
                'setup' => $f->inSetup(),
                'database' => $f->database_name,
            ])->values(),
            'stats' => $stats,
            'backups' => BackupStatus::read()->summary(),
            // Shown once after provisioning: the generated admin password.
            'provisioned' => session('provisioned'),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Control/Facilities/Create', ['tiers' => FacilityRequest::TIERS]);
    }

    public function store(Request $request, FacilityProvisioner $provisioner): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'tier' => ['nullable', 'integer', 'in:1,2,3'],
            'admin_email' => ['nullable', 'email', 'max:255'],
        ]);

        try {
            $result = $provisioner->provision(
                name: $data['name'],
                tier: isset($data['tier']) ? (int) $data['tier'] : null,
                seed: true,
                adminEmail: $data['admin_email'] ?? null,
            );
        } catch (RuntimeException $e) {
            return back()->withInput()->withErrors(['name' => $e->getMessage()]);
        }

        $tenant = $result['tenant'];

        // The admin password is shown once, via a one-time flash message.
        return redirect()
            ->route('control.facilities.index')
            ->with('provisioned', [
                'name' => $tenant->name,
                'id' => $tenant->id,
                'database' => $tenant->database_name,
                'admin_password' => $result['admin_password'],
            ]);
    }

    public function suspend(Tenant $tenant): RedirectResponse
    {
        $tenant->update(['status' => 'suspended']);

        return back()->with('success', "Facility '{$tenant->name}' suspended.");
    }

    public function activate(Tenant $tenant): RedirectResponse
    {
        $tenant->update(['status' => 'active']);

        return back()->with('success', "Facility '{$tenant->name}' activated.");
    }

    /**
     * Temporary (Onboarding v2): take a facility out of setup mode by hand,
     * unlocking its clinical features, until document review (phase 5) does it.
     */
    public function verify(Tenant $tenant): RedirectResponse
    {
        $tenant->update(['verification_status' => Tenant::VERIFIED]);

        return back()->with('success', "'{$tenant->name}' is verified. All features are open.");
    }

    public function destroy(Request $request, Tenant $tenant): RedirectResponse
    {
        $request->validate(['confirm' => ['required', 'in:'.$tenant->id]]);

        $name = $tenant->name;
        $tenant->delete(); // fires ReleaseOrResetTenantDatabase (resets the pool DB)

        return redirect()
            ->route('control.facilities.index')
            ->with('success', "Facility '{$name}' offboarded; its database was reset and returned to the pool.");
    }
}
