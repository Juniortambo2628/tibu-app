<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Mail\CoAdminInvite;
use App\Models\Role;
use App\Models\User;
use App\Support\FacilityBranding;
use App\Support\Permissions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Throwable;

/**
 * Invite a co-administrator from the setup checklist (Onboarding v2, phase
 * 2c): a second admin means the facility is never locked out. The invitee
 * gets an email with a link to choose their own password.
 */
class CoAdminController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $this->requirePermission(Permissions::MANAGE_USERS);

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
        ], ['email.unique' => 'Someone at this facility already uses that email.']);

        $roleId = Role::query()->where('role_name', 'admin')->value('role_id');
        abort_unless($roleId, 500, 'The admin role is missing.');

        $user = User::create([
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'email' => $data['email'],
            'username' => Str::slug($data['first_name'].'.'.$data['last_name']).'.'.Str::lower(Str::random(4)),
            // Never used: they choose their own through the invite link.
            'password' => Str::password(32),
            'role_id' => $roleId,
            'is_active' => true,
        ]);
        // The link goes to this address, so reaching it proves the email.
        $user->forceFill(['email_verified_at' => now()])->save();

        $token = Password::broker()->createToken($user);
        try {
            Mail::to($user->email)->send(new CoAdminInvite(
                $user,
                $request->user(),
                FacilityBranding::name(),
                route('password.reset', ['token' => $token, 'email' => $user->email]),
            ));
        } catch (Throwable $e) {
            Log::warning('Co-admin invite email failed: '.$e->getMessage());
        }

        return back()->with('success', "Invitation sent to {$user->email}.");
    }
}
