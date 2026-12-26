<x-mail::message>
# {{ $request->facility_name }} is verified

Hello {{ $request->contact_name }},

Your documents check out. Patient records, appointments, billing and every other part of Tibu are now open, and your public pages are live.

<x-mail::button :url="$url">
Sign in to Tibu
</x-mail::button>

Regards,<br>
The Tibu team at OKJTech
</x-mail::message>
