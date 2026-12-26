<x-mail::message>
# {{ $tenant->name }} is ready

Hello {{ $request->contact_name }},

Your facility's Tibu workspace has been set up. Sign in as the facility administrator with **{{ $request->contact_email }}**.

<x-mail::button :url="$loginUrl">
Sign in to {{ $tenant->name }}
</x-mail::button>

If you haven't chosen a password yet, or have forgotten it, use [Forgot password]({{ $resetUrl }}) on the sign-in page. Bookmark your sign-in address: {{ $loginUrl }}

From there you can add your staff, set up your services and prices, and add your logo and contact details under Settings.
@if ($tenant->inSetup())

Your workspace starts in setup mode. Upload your licence and registration documents from the setup checklist and submit them for review. Patient records, billing and the other clinical features open once our team has approved all of your required documents.
@endif

Regards,<br>
The Tibu team at OKJTech
</x-mail::message>
