<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/** One reviewer action on an onboarding request (Onboarding v2, phase 5). Append-only. */
class OnboardingAudit extends Model
{
    use CentralConnection;

    public const UPDATED_AT = null;

    protected $fillable = [
        'facility_request_id', 'facility_document_id', 'central_user_id',
        'action', 'field', 'old_value', 'new_value', 'note',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(CentralUser::class, 'central_user_id');
    }

    public static function record(FacilityRequest $request, string $action, array $details = []): self
    {
        return self::create([
            'facility_request_id' => $request->getKey(),
            'central_user_id' => auth('central')->id(),
            'action' => $action,
            ...array_map(fn ($v) => is_array($v) ? json_encode($v) : $v, $details),
        ]);
    }
}
