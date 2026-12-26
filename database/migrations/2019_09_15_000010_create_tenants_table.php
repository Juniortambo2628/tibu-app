<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateTenantsTable extends Migration
{
    /**
     * Run the migrations.
     *
     * @return void
     */
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->string('id')->primary();

            // Facility (tenant) attributes managed by the control plane.
            $table->string('name');                      // facility name
            $table->unsignedTinyInteger('tier')->nullable(); // 1 = national, 2 = sub-county, 3 = community
            $table->string('status')->default('active'); // active | suspended
            $table->string('database_name')->nullable(); // the cPanel DB claimed from the pool

            $table->timestamps();
            $table->json('data')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
}
