<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Activity;
use App\Models\Patient;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/** Who opened, changed or exported what. Administrators only; read-only. */
class AuditLogController extends Controller
{
    private const TIMEZONE = 'Africa/Nairobi';

    /** Filter => the events it covers; "changed" is everything else. */
    private const KINDS = [
        'viewed' => [Activity::VIEWED],
        'exported' => [Activity::EXPORTED],
        'signed_in' => [Activity::SIGNED_IN],
    ];

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'kind' => ['nullable', 'in:viewed,changed,exported,signed_in'],
            'person' => ['nullable', 'string', 'max:100'],
            'patient_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
        ]);
        $kind = $filters['kind'] ?? null;

        $entries = Activity::query()
            ->when($kind === 'changed', fn ($q) => $q->where(fn ($q) => $q->whereNull('event')->orWhereNotIn('event', Activity::ACCESS)))
            ->when(self::KINDS[$kind] ?? null, fn ($q, $events) => $q->whereIn('event', $events))
            ->when($filters['person'] ?? null, fn ($q, $name) => $q->where('causer_name', 'like', '%'.addcslashes($name, '%_\\').'%'))
            ->when($filters['patient_id'] ?? null, fn ($q, $id) => $q->where('patient_id', $id))
            ->when($filters['from'] ?? null, fn ($q, $day) => $q->where('created_at', '>=', $this->startOf($day)))
            ->when($filters['to'] ?? null, fn ($q, $day) => $q->where('created_at', '<', $this->startOf($day)->addDay()))
            ->with('causer')
            ->latest('id')
            ->paginate(25)
            ->withQueryString();

        $patients = Patient::with('user')->whereKey(
            $entries->pluck('patient_id')->push($filters['patient_id'] ?? null)->filter()->unique()
        )->get()->keyBy('patient_id');
        $name = fn (?int $id) => $id === null ? null
            : (trim(($patients[$id]->user->first_name ?? '').' '.($patients[$id]->user->last_name ?? '')) ?: 'Patient removed');

        return Inertia::render('Admin/AuditLog/Index', [
            'entries' => $entries->through(fn (Activity $entry) => [
                'id' => $entry->id,
                'at' => $entry->created_at?->toIso8601String(),
                'kind' => $this->kindOf($entry),
                'what' => $entry->description,
                'who' => $entry->causer_name ?? (trim(($entry->causer->first_name ?? '').' '.($entry->causer->last_name ?? '')) ?: 'System'),
                'role' => $entry->causer->role ?? null,
                'patient_id' => $entry->patient_id,
                'patient' => $name($entry->patient_id),
                'ip_address' => $entry->ip_address,
                'changes' => $this->changes($entry),
            ]),
            'filters' => $filters,
            'patient' => $name(isset($filters['patient_id']) ? (int) $filters['patient_id'] : null),
        ]);
    }

    /** A day as people at the facility know it, in the database's time. */
    private function startOf(string $day): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $day, self::TIMEZONE)->setTimezone(config('app.timezone'));
    }

    private function kindOf(Activity $entry): string
    {
        foreach (self::KINDS as $kind => $events) {
            if (in_array($entry->event, $events, true)) {
                return $kind;
            }
        }

        return 'changed';
    }

    /** @return list<array{field: string, old: string, new: string}> */
    private function changes(Activity $entry): array
    {
        $new = (array) $entry->getExtraProperty('attributes');
        $old = (array) $entry->getExtraProperty('old');
        $changes = [];

        foreach ($new + $old as $field => $_) {
            $before = $this->text($old[$field] ?? null);
            $after = $entry->event === 'deleted' ? '' : $this->text($new[$field] ?? null);
            if ($before !== $after) {
                $changes[] = ['field' => ucfirst(str_replace('_', ' ', (string) $field)), 'old' => $before, 'new' => $after];
            }
        }

        return $changes;
    }

    private function text(mixed $value): string
    {
        return Str::limit(match (true) {
            is_bool($value) => $value ? 'Yes' : 'No',
            is_string($value) && preg_match('/^\d{4}-\d\d-\d\dT[\d:.]+(Z|\+\d\d:\d\d)$/', $value) === 1 => $this->date($value),
            is_string($value) && preg_match('/^\d{4}-\d\d-\d\d$/', $value) === 1 => CarbonImmutable::parse($value)->format('j M Y'),
            is_array($value) => (string) json_encode($value, JSON_UNESCAPED_UNICODE),
            default => (string) $value,
        }, 200);
    }

    private function date(string $value): string
    {
        $date = CarbonImmutable::parse($value);

        // Earlier entries hold a day without a time as midnight.
        return $date->format('H:i:s') === '00:00:00'
            ? $date->format('j M Y')
            : $date->setTimezone(self::TIMEZONE)->format('j M Y, H:i');
    }
}
