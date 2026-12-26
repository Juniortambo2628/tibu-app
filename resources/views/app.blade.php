<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        @php
            // The facility's own favicon and brand colour, when it has set them
            // (App\Support\FacilityBranding; the colour is a validated #rrggbb).
            $facilitySettings = tenancy()->initialized ? \App\Support\FacilityBranding::settings() : [];
            $facilityFavicon = $facilitySettings ? \App\Support\FacilityBranding::faviconUrl($facilitySettings) : null;
            $facilityBrandCss = $facilitySettings ? \App\Support\FacilityBranding::brandCss($facilitySettings) : null;
        @endphp
        @if ($facilityFavicon)
            <link rel="icon" href="{{ $facilityFavicon }}">
        @else
            <x-tibu-favicon />
        @endif

        <title inertia>{{ \App\Support\FacilityBranding::name() }}</title>

        <!-- Scripts -->
        @routes(nonce: Illuminate\Support\Facades\Vite::cspNonce())
        @viteReactRefresh
        @vite(['resources/js/app.jsx'])
        
        @if ($facilityBrandCss)
            <style>{!! $facilityBrandCss !!}</style>
        @endif
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
