<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Mail\BackupsNeedAttention;
use App\Models\CentralUser;
use App\Support\BackupStatus;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/** Daily: tell every superadmin when backups have failed, stopped, or don't restore. */
class BackupCheck extends Command
{
    protected $signature = 'tibu:backup-check';

    protected $description = 'Email superadmins when backups have failed or stopped.';

    public function handle(): int
    {
        $failures = BackupStatus::read()->failures();
        if ($failures === []) {
            $this->info('Nothing to report.');

            return self::SUCCESS;
        }

        foreach ($failures as $failure) {
            Log::error("Backups: {$failure}");
            $this->error($failure);
        }
        foreach (CentralUser::query()->pluck('email') as $email) {
            try {
                Mail::to($email)->send(new BackupsNeedAttention($failures));
            } catch (Throwable $e) {
                Log::warning('Backup alert email failed: '.$e->getMessage());
            }
        }

        return self::FAILURE;
    }
}
