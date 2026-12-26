<?php

use App\Providers\AppServiceProvider;
use App\Providers\TenancyServiceProvider;
use Laravel\Reverb\ApplicationManagerServiceProvider;
use Laravel\Reverb\ReverbServiceProvider;

return [
    AppServiceProvider::class,
    TenancyServiceProvider::class,
    ApplicationManagerServiceProvider::class,
    ReverbServiceProvider::class,
];
