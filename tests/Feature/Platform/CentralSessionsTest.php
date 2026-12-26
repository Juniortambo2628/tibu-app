<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * Production keeps sessions in the database, and central pages (website,
 * Get Started, /control) read them from the central database. The shared test
 * database holds both schemas, so check the central migrations on their own.
 */
class CentralSessionsTest extends TestCase
{
    protected bool $tenancy = false;

    public function test_the_central_schema_has_a_sessions_table(): void
    {
        config(['database.connections.central_only' => [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'prefix' => '',
            'foreign_key_constraints' => true,
        ]]);

        Artisan::call('migrate', [
            '--database' => 'central_only',
            '--path' => 'database/migrations',
            '--force' => true,
        ]);

        $this->assertTrue(Schema::connection('central_only')->hasTable('tenants'));
        $this->assertTrue(Schema::connection('central_only')->hasTable('sessions'));
        $this->assertFalse(Schema::connection('central_only')->hasTable('patients'));
    }
}
