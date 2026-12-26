<?php

namespace Tests\Feature\Platform;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class TrustedProxiesTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Route::get('/__proxy-probe', fn (Request $request) => [
            'secure' => $request->isSecure(),
            'ip' => $request->ip(),
            'host' => $request->getHost(),
        ]);
    }

    private function probe(string $remoteAddr)
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $remoteAddr])
            ->withHeaders([
                'X-Forwarded-For' => '203.0.113.9',
                'X-Forwarded-Proto' => 'https',
                'X-Forwarded-Host' => 'evil.example',
            ])
            ->getJson('/__proxy-probe');
    }

    public function test_forwarded_headers_are_ignored_by_default(): void
    {
        config(['trustedproxy.proxies' => null]);

        $this->probe('198.51.100.7')
            ->assertOk()
            ->assertJson(['secure' => false, 'ip' => '198.51.100.7']);
    }

    public function test_a_configured_proxy_is_trusted_for_ip_and_scheme(): void
    {
        config(['trustedproxy.proxies' => '10.0.0.0/8, 127.0.0.1']);

        $this->probe('127.0.0.1')
            ->assertOk()
            ->assertJson(['secure' => true, 'ip' => '203.0.113.9'])
            ->assertJsonMissing(['host' => 'evil.example']);
    }

    public function test_a_client_that_is_not_a_configured_proxy_cannot_spoof(): void
    {
        config(['trustedproxy.proxies' => '127.0.0.1']);

        $this->probe('198.51.100.7')
            ->assertOk()
            ->assertJson(['secure' => false, 'ip' => '198.51.100.7']);
    }
}
