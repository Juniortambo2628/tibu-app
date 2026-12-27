<?php

declare(strict_types=1);

namespace App\Support;

use Carbon\CarbonImmutable;
use Throwable;

/**
 * How the server's backups are doing, from the small status file that
 * scripts/backup.sh keeps (see docs/BACKUPS.md).
 */
class BackupStatus
{
    /** Backups are nightly and restore checks weekly; both get some slack. */
    public const BACKUP_HOURS = 28;

    public const VERIFY_DAYS = 9;

    /** @param array<string, string> $values */
    public function __construct(private array $values) {}

    public static function path(): string
    {
        return storage_path('app/backup-status.txt');
    }

    public static function read(): self
    {
        $values = [];
        foreach (is_file(self::path()) ? (file(self::path(), FILE_IGNORE_NEW_LINES) ?: []) : [] as $line) {
            [$key, $value] = array_pad(explode('=', $line, 2), 2, '');
            $values[$key] = $value;
        }

        return new self($values);
    }

    /** Set up by a person, who has saved the key; nothing is scheduled before that. */
    public function ready(): bool
    {
        return $this->get('key_saved') === 'yes';
    }

    /**
     * What has gone wrong and needs someone today.
     *
     * @return list<string>
     */
    public function failures(): array
    {
        if (! $this->ready()) {
            return [];
        }

        $failures = [];
        if ($error = $this->get('backup_error')) {
            $failures[] = "The last backup failed: {$error}.";
        } elseif ($this->olderThan('backup_at', now()->subHours(self::BACKUP_HOURS))) {
            $failures[] = 'There has been no backup since '.$this->when('backup_at').'.';
        }

        if ($error = $this->get('offsite_error')) {
            $failures[] = "The last copy off the server failed: {$error}.";
        } elseif ($this->get('offsite_at') && $this->olderThan('offsite_at', now()->subHours(self::BACKUP_HOURS))) {
            $failures[] = 'Nothing has been copied off the server since '.$this->when('offsite_at').'.';
        }

        if ($error = $this->get('verify_error')) {
            $failures[] = "The last restore check failed: {$error}.";
        } elseif ($this->olderThan('verified_at', now()->subDays(self::VERIFY_DAYS))) {
            $failures[] = 'No backup has been test-restored since '.$this->when('verified_at').'.';
        }

        return $failures;
    }

    /**
     * For the control plane.
     *
     * @return array{tone: string, title: string, lines: list<string>}
     */
    public function summary(): array
    {
        if (! $this->ready()) {
            return ['tone' => 'warning', 'title' => 'Backups are not set up', 'lines' => [
                'Run scripts/backup.sh setup on the server (docs/BACKUPS.md).',
            ]];
        }
        if ($failures = $this->failures()) {
            return ['tone' => 'danger', 'title' => 'Backups need attention', 'lines' => $failures];
        }

        $lines = ['Last backup '.$this->when('backup_at').'. Last test restore '.$this->when('verified_at').'.'];
        if (! $this->get('offsite_at')) {
            return ['tone' => 'warning', 'title' => 'Backups are only on this server', 'lines' => [
                ...$lines, 'If the server is lost, so are they. Run scripts/backup.sh setup-offsite (docs/BACKUPS.md).',
            ]];
        }

        return ['tone' => 'success', 'title' => 'Backups are working', 'lines' => [
            ...$lines, 'Last copy off the server '.$this->when('offsite_at').'.',
        ]];
    }

    private function get(string $key): string
    {
        return trim($this->values[$key] ?? '');
    }

    private function time(string $key): ?CarbonImmutable
    {
        try {
            return $this->get($key) === '' ? null : CarbonImmutable::parse($this->get($key));
        } catch (Throwable) {
            return null;
        }
    }

    private function olderThan(string $key, \DateTimeInterface $limit): bool
    {
        $time = $this->time($key);

        return $time === null || $time->lt($limit);
    }

    private function when(string $key): string
    {
        return $this->time($key)?->timezone('Africa/Nairobi')->format('j M Y, H:i') ?? 'it was set up';
    }
}
