<x-mail::message>
# {{ $label }} {{ $expired ? 'has expired' : 'expires soon' }}

Hello {{ $request->contact_name }},

@if ($expired)
The {{ $label }} we hold for {{ $request->facility_name }} expired on {{ $document->expires_on->format('j F Y') }}. Please upload the renewed one so your records stay current.
@else
The {{ $label }} we hold for {{ $request->facility_name }} expires on {{ $document->expires_on->format('j F Y') }}. Once you have the renewal, upload it and we will check it as before.
@endif

<x-mail::button :url="$url">
Upload the renewal
</x-mail::button>

Regards,<br>
The Tibu team at OKJTech
</x-mail::message>
