<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/**
 * An official document a facility uploaded for verification (Onboarding v2,
 * phase 3). Central; the file is on the private "onboarding" disk.
 */
class FacilityDocument extends Model
{
    use CentralConnection;

    public const DISK = 'onboarding';

    public const UPLOADED = 'uploaded';

    public const PROCESSING = 'processing';

    public const EXTRACTED = 'extracted';

    public const ACCEPTED = 'accepted';

    public const REJECTED = 'rejected';

    protected $fillable = [
        'tenant_id', 'type', 'path', 'original_name', 'mime', 'size', 'sha256',
        'uploaded_by', 'status', 'reject_reason', 'expires_on', 'fields', 'extraction', 'text',
    ];

    protected $hidden = ['text'];

    protected function casts(): array
    {
        return ['size' => 'integer', 'expires_on' => 'date:Y-m-d', 'fields' => 'array', 'extraction' => 'array', 'reviewed_at' => 'datetime'];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    /** Remove the row and its file. */
    public function deleteWithFile(): void
    {
        Storage::disk(self::DISK)->delete($this->path);
        $this->delete();
    }
}
