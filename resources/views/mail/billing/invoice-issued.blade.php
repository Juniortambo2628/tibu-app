<x-mail::message>
# Invoice {{ $invoice->number }}

Hello,

Here is the Tibu invoice for **{{ $facility }}**.

<x-mail::table>
| | |
| :-- | --: |
| {{ $invoice->description }} | **{{ $amount }}** |
| Issued | {{ $invoice->issued_on->format('j M Y') }} |
| Due | {{ $invoice->due_on->format('j M Y') }} |
</x-mail::table>

@if ($instructions)
**How to pay:** {{ $instructions }}
@endif

Please quote **{{ $invoice->number }}** as the payment reference. Reply to this email with any questions.

Regards,<br>
OKJTech billing
</x-mail::message>
