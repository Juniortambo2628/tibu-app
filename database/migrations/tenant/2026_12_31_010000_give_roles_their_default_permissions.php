<?php

use App\Support\Permissions;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Adding a user used to reset their role to the default permissions, which is
 * also how a role got permissions added in later releases. It no longer does,
 * so give every role the defaults it lacks once. Nothing is taken away. From
 * now on a release that adds a permission grants it in its own migration.
 */
return new class extends Migration
{
    public function up(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (Permissions::roleMap() as $name => $permissions) {
            $role = Role::where('name', $name)->where('guard_name', 'web')->first();
            if (! $role) {
                continue;
            }

            foreach ($permissions as $permission) {
                Permission::firstOrCreate(['name' => $permission, 'guard_name' => 'web']);
            }
            $role->givePermissionTo($permissions);
        }
    }

    public function down(): void
    {
        // Which permissions were missing isn't recorded.
    }
};
