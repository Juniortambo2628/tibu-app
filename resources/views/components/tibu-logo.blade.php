{{--
    The official Tibu logo (App\Support\TibuBrand).
    variant: full (the pink wordmark, for light backgrounds) | light (the white
    wordmark, for dark ones) | mark (the pink square icon) | emblem (the white
    wordmark on transparent).
    size: height in pixels.
--}}
@props(['variant' => 'full', 'size' => 32, 'absolute' => false])
@php
    use App\Support\TibuBrand;
    $src = match ($variant) {
        'mark' => TibuBrand::MARK,
        'emblem' => TibuBrand::EMBLEM,
        'light' => TibuBrand::LOCKUP_LIGHT,
        default => TibuBrand::LOCKUP_DARK,
    };
    $src = $absolute ? url($src) : $src;
    // The wordmark is 1626 × 641; the mark is square.
    $width = $variant === 'mark' ? $size : (int) round($size * 1626 / 641);
@endphp
<img src="{{ $src }}" width="{{ $width }}" height="{{ $size }}"
     {{ $attributes->merge(['alt' => TibuBrand::NAME]) }}>
