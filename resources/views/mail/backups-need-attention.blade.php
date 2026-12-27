<x-mail::message>
# Tibu backups need attention

@foreach ($failures as $failure)
- {{ $failure }}
@endforeach

On the server, `scripts/backup.sh run` tries again and shows what went wrong. `docs/BACKUPS.md` explains the rest.

This email comes every morning until the backups work again.
</x-mail::message>
