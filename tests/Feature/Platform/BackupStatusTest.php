<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use App\Mail\BackupsNeedAttention;
use App\Models\CentralUser;
use App\Support\BackupStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Superadmins find out when backups fail, stop or don't restore. */
class BackupStatusTest extends TestCase
{
    use RefreshDatabase;

    protected bool $tenancy = false;

    private CentralUser $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = CentralUser::create(['name' => 'Ops', 'email' => 'ops@okjtech.example', 'password' => 'secret-password']);
        Mail::fake();
    }

    protected function tearDown(): void
    {
        @unlink(BackupStatus::path());
        parent::tearDown();
    }

    /** @param array<string, string> $changes */
    private function record(array $changes = []): void
    {
        $values = array_merge([
            'key_saved' => 'yes',
            'backup_at' => now()->subHours(6)->toIso8601ZuluString(),
            'offsite_at' => now()->subHours(6)->toIso8601ZuluString(),
            'verified_at' => now()->subDays(3)->toIso8601ZuluString(),
            'backup_error' => '', 'offsite_error' => '', 'verify_error' => '',
        ], $changes);
        file_put_contents(BackupStatus::path(), implode("\n", array_map(fn ($k, $v) => "{$k}={$v}", array_keys($values), $values))."\n");
    }

    private function assertAlerts(string $about): void
    {
        $this->artisan('tibu:backup-check')->assertFailed();
        Mail::assertSent(BackupsNeedAttention::class, fn (BackupsNeedAttention $mail) => $mail->hasTo('ops@okjtech.example')
            && count($mail->failures) === 1 && str_contains($mail->failures[0], $about)
            && str_contains($mail->render(), $about));
    }

    private function assertShown(string $tone, string $title): void
    {
        $this->actingAs($this->admin, 'central')->get('/control')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('backups.tone', $tone)->where('backups.title', $title));
    }

    public function test_working_backups_send_nothing(): void
    {
        $this->record();
        $this->artisan('tibu:backup-check')->assertSuccessful();
        Mail::assertNothingSent();
        $this->assertShown('success', 'Backups are working');
    }

    public function test_a_failed_backup_is_reported(): void
    {
        $this->record(['backup_error' => 'not enough free disk space for a backup']);
        $this->assertAlerts('not enough free disk space');
        $this->assertShown('danger', 'Backups need attention');
    }

    public function test_backups_that_silently_stopped_are_reported(): void
    {
        $this->record(['backup_at' => now()->subHours(30)->toIso8601ZuluString()]);
        $this->assertAlerts('There has been no backup since');
    }

    public function test_a_failed_copy_and_a_failed_restore_check_are_reported(): void
    {
        $this->record(['offsite_error' => 'could not copy the backup off the server']);
        $this->assertAlerts('copy off the server failed');

        Mail::fake();
        $this->record(['verified_at' => now()->subDays(10)->toIso8601ZuluString()]);
        $this->assertAlerts('test-restored');
    }

    public function test_the_control_plane_says_when_backups_are_missing_or_only_on_the_server(): void
    {
        $this->assertShown('warning', 'Backups are not set up');
        $this->artisan('tibu:backup-check')->assertSuccessful();

        $this->record(['offsite_at' => '']);
        $this->assertShown('warning', 'Backups are only on this server');
        $this->artisan('tibu:backup-check')->assertSuccessful();
        Mail::assertNothingSent();
    }
}
