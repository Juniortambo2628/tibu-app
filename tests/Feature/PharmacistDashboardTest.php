<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** The pharmacist's dashboard counts what happened, not placeholders. */
class PharmacistDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_counts_todays_dispensing_and_low_stock(): void
    {
        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        $this->seed(RolePermissionsSeeder::class);

        $pharmacist = User::factory()->create(['role_id' => Role::where('role_name', 'pharmacist')->value('role_id')]);
        $pharmacist->assignRole('pharmacist');

        Prescription::factory()->create(['status' => 'dispensed', 'dispensed_at' => now()]);
        Prescription::factory()->create(['status' => 'dispensed', 'dispensed_at' => now()->subDays(2)]);
        Prescription::factory()->create(['status' => 'pending', 'dispensed_at' => null]);

        Medication::factory()->create(['stock_quantity' => 12]);
        Medication::factory()->create(['stock_quantity' => 0]);
        Medication::factory()->create(['stock_quantity' => 500]);

        $this->actingAs($pharmacist)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Pharmacist')
                ->where('stats.dispensed_today', 1)
                ->where('stats.low_stock', 1));
    }
}
