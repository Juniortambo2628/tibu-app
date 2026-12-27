<?php

declare(strict_types=1);

namespace Tests\Feature\Platform;

use Illuminate\Contracts\Process\ProcessResult;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

/** scripts/backup.sh against real databases: what it saves can be restored. */
class BackupScriptTest extends TestCase
{
    protected bool $tenancy = false;

    private const CENTRAL = 'bktest_tibu';

    private const FACILITY = 'bktest_tibu_f_lake-side';

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['bash', 'gpg', 'mariadb-dump', 'rclone', 'flock'] as $tool) {
            if (! getenv('CI') && Process::run(['which', $tool])->failed()) {
                $this->markTestSkipped("{$tool} is not installed here; CI has it.");
            }
        }

        $this->dir = sys_get_temp_dir().'/tibu-backup-test-'.getmypid();
        $storage = "{$this->dir}/app/shared/storage";
        foreach (['home', 'offsite', 'app/shared/storage/app/onboarding', 'app/shared/storage/tenantlake-side/app/private', 'app/shared/storage/logs'] as $folder) {
            File::ensureDirectoryExists("{$this->dir}/{$folder}");
        }
        file_put_contents("{$storage}/tenantlake-side/app/private/receipt.txt", 'a receipt');
        file_put_contents("{$storage}/logs/laravel.log", 'not wanted');

        $db = config('database.connections.mysql');
        file_put_contents("{$this->dir}/app/shared/.env", implode("\n", [
            'APP_KEY=base64:test', "DB_HOST={$db['host']}", "DB_PORT={$db['port']}", 'DB_DATABASE='.self::CENTRAL,
            "DB_USERNAME={$db['username']}", "DB_PASSWORD=\"{$db['password']}\"", 'TENANT_DB_PREFIX=bktest_tibu_f_', '',
        ]));

        $this->dropDatabases();
        DB::statement('CREATE DATABASE `'.self::CENTRAL.'`');
        DB::statement('CREATE TABLE `'.self::CENTRAL.'`.tenants (id VARCHAR(50) PRIMARY KEY, database_name VARCHAR(90) NULL)');
        DB::statement('CREATE DATABASE `'.self::FACILITY.'`');
        DB::statement('CREATE TABLE `'.self::FACILITY.'`.patients (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(90) CHARACTER SET utf8mb4)');
        DB::insert('INSERT INTO `'.self::FACILITY.'`.patients (name) VALUES (?), (?)', ['Wanjikũ 😀', "O'Brien"]);
    }

    protected function tearDown(): void
    {
        if (isset($this->dir)) {
            $this->dropDatabases();
            File::deleteDirectory($this->dir);
        }
        parent::tearDown();
    }

    private function dropDatabases(): void
    {
        foreach ([self::CENTRAL, self::FACILITY, 'bktest_tibu_f_zz_backup_check'] as $name) {
            DB::statement("DROP DATABASE IF EXISTS `{$name}`");
        }
    }

    private function backup(string $command, string $input = ''): ProcessResult
    {
        return Process::env(['HOME' => "{$this->dir}/home", 'APP_ROOT' => "{$this->dir}/app"])->timeout(60)->input($input)
            ->run('bash '.escapeshellarg(base_path('scripts/backup.sh'))." {$command}");
    }

    /** @return array<string, string> */
    private function recorded(): array
    {
        parse_str(str_replace("\n", '&', (string) file_get_contents("{$this->dir}/app/shared/storage/app/backup-status.txt")), $values);

        return $values;
    }

    /** @return list<string> */
    private function names(): array
    {
        return array_column(DB::select('SELECT name FROM `'.self::FACILITY.'`.patients ORDER BY id'), 'name');
    }

    public function test_a_backup_restores_after_the_data_and_the_local_copy_are_lost(): void
    {
        $run = $this->backup('run');
        $this->assertTrue($run->successful(), $run->errorOutput());
        file_put_contents("{$this->dir}/home/.config/tibu-backup/offsite.env", "OFFSITE_PATH={$this->dir}/offsite\n");
        sleep(1); // a second backup needs a name of its own
        $run = $this->backup('run');
        $this->assertTrue($run->successful(), $run->errorOutput());

        [$stamp] = array_map('basename', File::directories("{$this->dir}/offsite"));
        $folder = "{$this->dir}/offsite/{$stamp}";
        $this->assertFileExists("{$folder}/".self::CENTRAL.'.sql.gz.gpg');
        $this->assertFileExists("{$folder}/".self::FACILITY.'.sql.gz.gpg');

        $verify = $this->backup('verify');
        $this->assertTrue($verify->successful(), $verify->errorOutput());
        $this->assertStringContainsString('from the off-site copy', $verify->output());
        $this->assertSame([], DB::select("SHOW DATABASES LIKE '%backup\\_check'"));
        $this->assertNotEmpty($this->recorded()['verified_at']);
        $this->assertSame('2', $this->recorded()['databases']);

        File::deleteDirectory("{$this->dir}/home/backups");
        DB::statement('TRUNCATE `'.self::FACILITY.'`.patients');
        $this->assertTrue($this->backup("fetch {$stamp}")->successful());

        $this->assertFalse($this->backup('restore-db '.self::FACILITY." {$stamp}", "no\n")->successful());
        $this->assertSame([], $this->names());
        $restore = $this->backup('restore-db '.self::FACILITY." {$stamp}", self::FACILITY."\n");
        $this->assertTrue($restore->successful(), $restore->errorOutput());
        $this->assertSame(['Wanjikũ 😀', "O'Brien"], $this->names());

        $this->assertTrue($this->backup("restore-files {$this->dir}/files {$stamp}")->successful());
        $this->assertStringEqualsFile("{$this->dir}/files/tenantlake-side/app/private/receipt.txt", 'a receipt');
        $this->assertFileDoesNotExist("{$this->dir}/files/logs/laravel.log");
        $this->assertTrue($this->backup("restore-env {$this->dir}/env {$stamp}")->successful());
        $this->assertFileEquals("{$this->dir}/app/shared/.env", "{$this->dir}/env");
    }

    public function test_a_damaged_backup_or_a_wrong_key_fails_the_check_and_changes_nothing(): void
    {
        $this->assertTrue($this->backup('run')->successful());
        $key = "{$this->dir}/home/.config/tibu-backup/key";
        $saved = (string) file_get_contents($key);

        file_put_contents($key, "wrong\n");
        $this->assertFalse($this->backup('verify')->successful());
        $this->assertStringContainsString('does not restore', $this->recorded()['verify_error']);
        $this->assertFalse($this->backup('restore-db '.self::FACILITY, self::FACILITY."\n")->successful());
        file_put_contents($key, $saved);

        $file = File::glob("{$this->dir}/home/backups/tibu/*/".self::FACILITY.'.sql.gz.gpg')[0];
        file_put_contents($file, substr((string) file_get_contents($file), 0, -20));
        $this->assertFalse($this->backup('verify')->successful());
        $this->assertFalse($this->backup('restore-db '.self::FACILITY, self::FACILITY."\n")->successful());
        $this->assertCount(2, $this->names());
    }

    public function test_a_failed_backup_is_recorded_and_leaves_nothing_half_done(): void
    {
        $env = "{$this->dir}/app/shared/.env";
        file_put_contents($env, str_replace('DB_DATABASE='.self::CENTRAL, 'DB_DATABASE=bktest_missing', (string) file_get_contents($env)));

        $this->assertFalse($this->backup('run')->successful());
        $this->assertNotEmpty($this->recorded()['backup_error']);
        $this->assertArrayNotHasKey('backup_at', $this->recorded());
        $this->assertFalse($this->backup('verify')->successful());
    }
}
