{{--
    The root template of the public website pages (App\Support\SitePages):
    the Tibu platform website and each facility's own website, drawn with the
    OKJT kit (@okjt/site) by resources/js/site.jsx. No Bootstrap here.
--}}
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        {{-- Tibu is light by design (okjt.config.js colorScheme): browsers don't darken it. --}}
        <meta name="color-scheme" content="only light">
        @php
            $facilitySettings = tenancy()->initialized ? \App\Support\FacilityBranding::settings() : [];
            $facilityFavicon = $facilitySettings ? \App\Support\FacilityBranding::faviconUrl($facilitySettings) : null;
            $facilityBrandCss = $facilitySettings ? \App\Support\FacilityBranding::brandCss($facilitySettings) : null;
            // Server-rendered title and description for search engines and link
            // previews; the page keeps them up to date as visitors move around.
            $seo = $page['props']['seo'] ?? [];
            $siteName = tenancy()->initialized ? \App\Support\FacilityBranding::name($facilitySettings) : 'Tibu';
        @endphp
        @if ($facilityFavicon)
            <link rel="icon" href="{{ $facilityFavicon }}">
        @else
            <x-tibu-favicon />
        @endif

        <title inertia>{{ filled($seo['title'] ?? null) ? $seo['title'].' · '.$siteName : $siteName }}</title>
        @if (filled($seo['description'] ?? null))
            <meta name="description" content="{{ $seo['description'] }}">
        @endif
        @if (($seo['index'] ?? true) === false)
            <meta name="robots" content="noindex">
        @endif

        @routes(nonce: Illuminate\Support\Facades\Vite::cspNonce())
        @viteReactRefresh
        @vite(['resources/js/site.jsx'])

        @if ($facilityBrandCss)
            <style>{!! $facilityBrandCss !!}</style>
        @endif
        @inertiaHead
    </head>
    <body class="okjt-site antialiased">
        @inertia
    </body>
</html>
