<?php

use App\Support\StoredTimes;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        StoredTimes::shift(3);
    }

    public function down(): void
    {
        StoredTimes::shift(-3);
    }
};
