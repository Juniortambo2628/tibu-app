<?php

use App\Models\Role;
use App\Support\Permissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * Gives every facility the full set of roles. New facilities used to get only
 * "admin", so nobody could add a doctor and patients couldn't register.
 *
 * Only missing roles are added, with their default permissions (see
 * Role::syncSpatieRole). A role that is already there keeps its permissions.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles')) {
            return;
        }

        foreach (array_keys(Permissions::roleMap()) as $name) {
            Role::firstOrCreate(['role_name' => $name]);
        }
    }

    public function down(): void
    {
        // People may already hold these roles.
    }
};
