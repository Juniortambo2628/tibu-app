<x-mail::message>
# Confirm your email

Hello {{ $request->contact_name }},

Enter this code on the Tibu page to confirm your email and set up **{{ $request->facility_name }}**:

<x-mail::panel>
<span style="font-size: 28px; letter-spacing: 6px; font-weight: 700;">{{ $code }}</span>
</x-mail::panel>

The code works for {{ $minutes }} minutes. If you didn't ask to join Tibu, you can ignore this email.

Regards,<br>
The Tibu team at OKJTech
</x-mail::message>
