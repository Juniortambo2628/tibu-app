<?php

declare(strict_types=1);

namespace App\Models;

use App\Billing\Money;
use Illuminate\Database\Eloquent\Model;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/** A pricing template. Each facility's actual price lives on its subscription. */
class BillingPlan extends Model
{
    use CentralConnection;

    public const INTERVALS = ['monthly' => 'Monthly', 'quarterly' => 'Quarterly', 'annual' => 'Annual'];

    protected $fillable = ['name', 'description', 'amount_minor', 'currency', 'interval', 'active'];

    protected function casts(): array
    {
        return ['amount_minor' => 'integer', 'active' => 'boolean'];
    }

    public function price(): string
    {
        return Money::format($this->amount_minor, $this->currency).' / '.strtolower(self::INTERVALS[$this->interval] ?? $this->interval);
    }
}
