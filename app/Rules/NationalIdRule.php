<?php

declare(strict_types=1);

namespace App\Rules;

use App\Interop\NationalId;
use App\Models\Patient;
use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;
use InvalidArgumentException;

/**
 * Validates `national_id` against its `national_id_type`, and that no other
 * patient in this facility already has the same identifier.
 */
class NationalIdRule implements DataAwareRule, ValidationRule
{
    private array $data = [];

    public function __construct(private readonly ?int $ignorePatientId = null) {}

    public function setData(array $data): static
    {
        $this->data = $data;

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (blank($value)) {
            return;
        }

        $type = $this->data['national_id_type'] ?? null;
        if (blank($type)) {
            return; // national_id_type's own required_with rule reports this.
        }

        try {
            $id = NationalId::make((string) $type, (string) $value);
        } catch (InvalidArgumentException $e) {
            $fail($e->getMessage());

            return;
        }

        $taken = Patient::query()
            ->where('national_id_type', $id->type)
            ->where('national_id', $id->value)
            ->when($this->ignorePatientId, fn ($q) => $q->where('patient_id', '!=', $this->ignorePatientId))
            ->exists();

        if ($taken) {
            $fail('Another patient at this facility already has this identifier.');
        }
    }
}
