<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Onboarding\DocumentTypes;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Reviewing one verification document (Onboarding v2, phase 5): the file
 * beside its fields, pre-filled by OCR and editable, then accept or reject.
 * Every change is audited (who, when, old → new).
 */
class DocumentReviewController extends Controller
{
    public function show(FacilityRequest $facilityRequest, FacilityDocument $document): Response
    {
        $this->ownedBy($facilityRequest, $document);

        $fields = $document->fields ?? [];
        $schema = DocumentTypes::FIELDS[$document->type] ?? [];
        // Fields the parser found that aren't in the schema are shown too.
        foreach (array_keys($fields) as $extra) {
            $schema[$extra] ??= ucfirst(str_replace('_', ' ', $extra));
        }

        $others = FacilityDocument::query()->where('tenant_id', $document->tenant_id)
            ->get(['id', 'type', 'status'])
            ->sortBy(fn ($d) => array_search($d->type, array_keys(DocumentTypes::TYPES), true))->values();

        return Inertia::render('Control/Requests/Document', [
            'request' => ['id' => $facilityRequest->id, 'facility_name' => $facilityRequest->facility_name],
            'document' => [
                'id' => $document->id,
                'type' => $document->type,
                'label' => DocumentTypes::TYPES[$document->type]['label'] ?? $document->type,
                'name' => $document->original_name,
                'mime' => $document->mime,
                'url' => route('control.documents.show', $document),
                'status' => $document->status,
                'reject_reason' => $document->reject_reason,
                'expires_on' => $document->expires_on?->toDateString(),
                'manual' => (bool) ($document->extraction['manual'] ?? DocumentTypes::TYPES[$document->type]['parser'] === 'manual'),
                'note' => $document->extraction['error'] ?? null,
                'read_by' => $document->extraction ? trim(($document->extraction['source'] ?? '').' '.($document->extraction['engine'] ?? '')) : null,
                'uploaded' => $document->updated_at->format('j M Y, H:i').($document->uploaded_by ? ' by '.$document->uploaded_by : ''),
            ],
            'fields' => collect($schema)->map(fn ($label, $name) => [
                'name' => $name,
                'label' => $label,
                'value' => self::display($fields[$name]['value'] ?? null),
                'confidence' => $fields[$name]['confidence'] ?? null,
                'source' => $fields[$name]['source'] ?? null,
            ])->values(),
            'rejectReasons' => DocumentTypes::REJECT_REASONS,
            'audit' => OnboardingAudit::query()->with('user:id,name')->where('facility_document_id', $document->id)
                ->latest('id')->limit(50)->get()->map(fn (OnboardingAudit $a) => self::auditRow($a)),
            'documents' => $others->map(fn ($d) => [
                'id' => $d->id, 'status' => $d->status, 'label' => DocumentTypes::TYPES[$d->type]['label'] ?? $d->type,
            ]),
        ]);
    }

    /** Save the reviewer's corrections; changed values become "manual". */
    public function update(Request $request, FacilityRequest $facilityRequest, FacilityDocument $document): RedirectResponse
    {
        $this->ownedBy($facilityRequest, $document);
        $data = $request->validate([
            'fields' => ['array'],
            'fields.*' => ['nullable', 'string', 'max:2000'],
            'expires_on' => ['nullable', 'date'],
        ]);

        $fields = $document->fields ?? [];
        $changed = 0;
        foreach ($data['fields'] ?? [] as $name => $value) {
            if (! preg_match('/^[a-z_]{1,40}$/', (string) $name)) {
                continue;
            }
            $old = self::display($fields[$name]['value'] ?? null);
            $new = trim((string) $value);
            if ($old === $new) {
                continue;
            }
            if ($new === '') {
                unset($fields[$name]);
            } else {
                $decoded = json_decode($new, true);
                $fields[$name] = ['value' => is_array($decoded) ? $decoded : $new, 'confidence' => 1.0, 'source' => 'manual'];
            }
            $this->audit($facilityRequest, $document, 'field_edited', ['field' => $name, 'old_value' => $old, 'new_value' => $new]);
            $changed++;
        }

        $expires = $data['expires_on'] ?? null;
        if ($expires !== $document->expires_on?->toDateString()) {
            $this->audit($facilityRequest, $document, 'field_edited', [
                'field' => 'expires_on', 'old_value' => $document->expires_on?->toDateString(), 'new_value' => $expires,
            ]);
            $document->expires_on = $expires;
            $changed++;
        }

        $document->fields = $fields;
        $document->save();

        return back()->with('success', $changed ? "Saved {$changed} ".str('change')->plural($changed).'.' : 'Nothing changed.');
    }

    public function accept(FacilityRequest $facilityRequest, FacilityDocument $document): RedirectResponse
    {
        $this->ownedBy($facilityRequest, $document);
        $document->forceFill([
            'status' => FacilityDocument::ACCEPTED, 'reject_reason' => null,
            'reviewed_by' => auth('central')->id(), 'reviewed_at' => now(),
        ])->save();
        $this->audit($facilityRequest, $document, 'document_accepted');

        return back()->with('success', (DocumentTypes::TYPES[$document->type]['label'] ?? 'Document').' accepted.');
    }

    public function reject(Request $request, FacilityRequest $facilityRequest, FacilityDocument $document): RedirectResponse
    {
        $this->ownedBy($facilityRequest, $document);
        $data = $request->validate([
            'reason' => ['required', Rule::in(array_keys(DocumentTypes::REJECT_REASONS))],
            'note' => ['nullable', 'required_if:reason,other', 'string', 'max:500'],
        ], ['note.required_if' => 'Say what is wrong, for the facility.']);

        $reason = $data['reason'] === 'other' ? $data['note'] : trim(DocumentTypes::REJECT_REASONS[$data['reason']].' '.($data['note'] ?? ''));
        $document->forceFill([
            'status' => FacilityDocument::REJECTED, 'reject_reason' => $reason,
            'reviewed_by' => auth('central')->id(), 'reviewed_at' => now(),
        ])->save();
        $this->audit($facilityRequest, $document, 'document_rejected', ['note' => $reason]);

        return back()->with('success', 'Rejected. The facility sees the reason on its documents page.');
    }

    /** A document belongs to the facility made from this request; anything else is a 404. */
    private function ownedBy(FacilityRequest $request, FacilityDocument $document): void
    {
        abort_unless($request->tenant_id && $document->tenant_id === $request->tenant_id, 404);
    }

    private function audit(FacilityRequest $request, FacilityDocument $document, string $action, array $details = []): void
    {
        OnboardingAudit::record($request, $action, ['facility_document_id' => $document->id, ...$details]);
    }

    public static function display(mixed $value): string
    {
        return match (true) {
            $value === null => '',
            is_bool($value) => $value ? 'yes' : 'no',
            is_array($value) => json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
            default => (string) $value,
        };
    }

    public static function auditRow(OnboardingAudit $a): array
    {
        return [
            'id' => $a->id,
            'action' => $a->action,
            'field' => $a->field,
            'old' => $a->old_value,
            'new' => $a->new_value,
            'note' => $a->note,
            'by' => $a->user?->name ?? 'System',
            'when' => $a->created_at?->format('j M Y, H:i'),
        ];
    }
}
