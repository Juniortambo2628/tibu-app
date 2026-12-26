<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browser security headers on every response. A response that sets one of
 * them itself (uploaded documents have a stricter policy) keeps its own.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        // @vite and @routes put this on their script tags.
        $nonce = Vite::useCspNonce();

        $response = $next($request);

        $headers = [
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'SAMEORIGIN',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
        ];
        if ($request->isSecure()) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000';
        }
        if ($this->needsPolicy($response)) {
            $name = config('security.csp_report_only') ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
            $headers[$name] = $this->policy($nonce, $request->isSecure());
        }

        foreach ($headers as $name => $value) {
            if (! $response->headers->has($name)) {
                $response->headers->set($name, $value);
            }
        }

        return $response;
    }

    /** Pages only: on a PDF the policy can stop the browser's own viewer. */
    private function needsPolicy(Response $response): bool
    {
        // The Vite dev server and Laravel's debug page load scripts of their own.
        if (Vite::isRunningHot() || (config('app.debug') && $response->isServerError())) {
            return false;
        }

        return ! $response->headers->has('Content-Security-Policy')
            && str_starts_with((string) $response->headers->get('Content-Type', 'text/html'), 'text/html');
    }

    private function policy(string $nonce, bool $secure): string
    {
        $video = 'https://'.config('services.jitsi.domain', 'meet.jit.si');

        return implode('; ', [
            "default-src 'self'",
            "script-src 'self' 'nonce-{$nonce}'",
            // Notifications, the upload field and charts add their styles as they run.
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "media-src 'self' data: blob:",
            "font-src 'self' data:",
            // wss: is the live-update server, which has its own host or port.
            "connect-src 'self' data: blob: wss:".($secure ? '' : ' ws:'),
            // Lab attachments are shown from data:, video calls from Jitsi.
            "frame-src 'self' data: blob: {$video}",
            "worker-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'self'",
        ]);
    }
}
