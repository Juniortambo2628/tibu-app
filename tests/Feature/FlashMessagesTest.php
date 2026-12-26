<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolePermissionsSeeder;
use Database\Seeders\SyncSpatieRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Redirect messages (->with('success', ...)) reach the React pages. */
class FlashMessagesTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        foreach (['admin', 'doctor', 'nurse', 'receptionist', 'lab_technician', 'pharmacist', 'patient'] as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
        $this->seed(SyncSpatieRolesSeeder::class);
        $this->seed(RolePermissionsSeeder::class);

        $user = User::factory()->create(['role_id' => Role::where('role_name', 'admin')->value('role_id')]);
        $user->assignRole('admin');

        return $user;
    }

    public function test_flashed_messages_are_shared_with_the_next_page(): void
    {
        $this->actingAs($this->admin())
            ->withSession(['success' => 'Patient updated successfully.', 'error' => 'Something went wrong.'])
            ->get('/patients')
            ->assertInertia(fn ($page) => $page
                ->where('flash.success', 'Patient updated successfully.')
                ->where('flash.error', 'Something went wrong.')
                ->missing('flash.info'));
    }

    public function test_a_new_api_token_is_revealed_once(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->post('/admin/api-tokens', ['name' => 'Lab analyser'])->assertRedirect();

        $this->actingAs($admin)->get('/admin/api-tokens')
            ->assertInertia(fn ($page) => $page->has('flash.new_api_token')->has('flash.success'));

        $this->actingAs($admin)->get('/admin/api-tokens')
            ->assertInertia(fn ($page) => $page->missing('flash.new_api_token'));
    }
}
