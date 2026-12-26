<?php

namespace Tests;

use Illuminate\Testing\TestResponse;

/**
 * Test response whose location assertions read facility-relative paths the
 * same way requests do: assertRedirect('/login') means this facility's login.
 */
class TenantTestResponse extends TestResponse
{
    public function assertLocation($uri)
    {
        return parent::assertLocation(is_string($uri) ? TestCase::facilityUri($uri) : $uri);
    }
}
