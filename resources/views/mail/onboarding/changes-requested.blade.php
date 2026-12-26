<x-mail::message>
# A few things to fix

Hello {{ $request->contact_name }},

We've checked the documents for **{{ $request->facility_name }}**. Before we can verify the facility, please:

{{ $request->changes_note }}

@if ($rejected)
@foreach ($rejected as $item)
- **{{ $item['label'] }}:** {{ $item['reason'] }}
@endforeach
@endif

<x-mail::button :url="$url">
Open your documents
</x-mail::button>

Reply to this email if anything is unclear.

Regards,<br>
The Tibu team at OKJTech
</x-mail::message>
