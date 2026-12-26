<x-mail::message>
# New facility request

**{{ $request->facility_name }}** has asked to join Tibu.

<x-mail::table>
| | |
| :-- | :-- |
| Contact | {{ $request->contact_name }}@if($request->contact_role) ({{ $request->contact_role }})@endif |
| Email | {{ $request->contact_email }} |
| Phone | {{ $request->contact_phone }} |
| Type | {{ \App\Onboarding\WizardOptions::label(\App\Onboarding\WizardOptions::facilityTypes(), $request->facility_type) ?? $request->tierLabel() ?? 'Not given' }} |
| Level | {{ $request->level ? 'Level '.$request->level : 'Not given' }} |
| County | {{ $request->county ?? 'Not given' }} |
| Services | {{ \App\Onboarding\WizardOptions::labels(\App\Onboarding\WizardOptions::SERVICES, $request->services) ?? 'Not given' }} |
</x-mail::table>

@if ($request->message)
> {{ $request->message }}
@endif

<x-mail::button :url="$reviewUrl">
Review request
</x-mail::button>
</x-mail::message>
