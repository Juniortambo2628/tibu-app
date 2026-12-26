<x-mail::message>
# Hello {{ $invitee->first_name }}

{{ trim($inviter->first_name.' '.$inviter->last_name) }} has invited you to be an administrator of **{{ $facilityName }}** on Tibu.

Choose your password to sign in:

<x-mail::button :url="$url">
Choose my password
</x-mail::button>

The link works for {{ $minutes }} minutes. If it has expired, use "Forgot password" on the sign-in page with {{ $invitee->email }}.

Regards,<br>
The Tibu team at OKJTech
</x-mail::message>
