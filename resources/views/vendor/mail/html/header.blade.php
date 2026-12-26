{{-- Email header: the facility's logo (or the Tibu mark) beside the sender's name. --}}
@props(['url'])
<tr>
<td class="header">
<a href="{{ $url }}" style="display: inline-flex; align-items: center; gap: 10px; text-decoration: none;">
<img src="{{ \App\Support\FacilityBranding::emailLogoUrl() }}" alt="" height="40" style="height: 40px; width: auto; max-width: 160px; border: 0; border-radius: 9px;">
<span style="font-size: 20px; font-weight: 700; color: #1c1b1b;">{!! $slot !!}</span>
</a>
</td>
</tr>
