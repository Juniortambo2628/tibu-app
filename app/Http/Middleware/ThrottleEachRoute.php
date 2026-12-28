<?php

namespace App\Http\Middleware;

use Illuminate\Routing\Middleware\ThrottleRequests;

/**
 * "throttle:5,1" counts each route on its own. Laravel's counts every such
 * route together per address, so people signing in at a clinic, who all share
 * its connection, could stop someone there from booking a visit.
 */
class ThrottleEachRoute extends ThrottleRequests
{
    protected function resolveRequestSignature($request)
    {
        $route = $request->route();

        return sha1(parent::resolveRequestSignature($request).'|'.$request->method().'|'.$route?->uri());
    }
}
