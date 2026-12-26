<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\CentralUser;
use Illuminate\Console\Command;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Support\Facades\Validator;

/**
 * Create the first (or another) superadmin of the Tibu control plane.
 */
class CreateSuperadmin extends Command
{
    protected $signature = 'tibu:create-superadmin
        {email : The superadmin email (login)}
        {--name= : Display name (defaults to the email)}
        {--password= : Password (a strong one is generated if omitted)}';

    protected $description = 'Create a control-plane superadmin account (central database).';

    public function handle(): int
    {
        $email = $this->argument('email');
        $name = $this->option('name') ?: $email;
        $password = $this->option('password') ?: Str::password(16, letters: true, numbers: true, symbols: false);

        $validator = Validator::make(
            ['email' => $email, 'password' => $password],
            ['email' => ['required', 'email'], 'password' => ['required', Password::min(10)]]
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        if (CentralUser::where('email', $email)->exists()) {
            $this->error("A superadmin with email {$email} already exists.");

            return self::FAILURE;
        }

        CentralUser::create([
            'name' => $name,
            'email' => $email,
            'password' => $password, // hashed by the model cast
        ]);

        $this->info("Superadmin created: {$email}");

        if (! $this->option('password')) {
            $this->newLine();
            $this->warn('Generated password (shown once — store it securely):');
            $this->line("  {$password}");
        }

        return self::SUCCESS;
    }
}
