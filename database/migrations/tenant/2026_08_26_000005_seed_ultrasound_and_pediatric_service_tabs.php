<?php

use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Intentionally empty. This used to add specialty service tabs
        // (Ultrasound, Pediatric clinic) to every facility; each facility now
        // defines its own services in CMS → Services.
    }

    public function down(): void
    {
        // Nothing to undo: any tabs with these names now belong to the facility.
    }
};
