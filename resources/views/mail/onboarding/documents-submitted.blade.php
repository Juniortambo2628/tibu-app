<x-mail::message>
# Documents ready for review

**{{ $request->facility_name }}** has uploaded its verification documents and submitted them for review.

Its clinical features stay locked until you verify it or ask for changes.

<x-mail::button :url="$reviewUrl">
Review documents
</x-mail::button>
</x-mail::message>
