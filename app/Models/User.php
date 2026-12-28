<?php

namespace App\Models;

use App\Support\Permissions;
use App\Traits\DescribesActivity;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Permission\Models\Permission as SpatiePermission;
use Spatie\Permission\Models\Role as SpatieRole;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements MustVerifyEmail
{
    use DescribesActivity, HasApiTokens, HasFactory, LogsActivity, Notifiable;
    use HasRoles {
        hasPermissionTo as traitHasPermissionTo;
        hasAnyPermission as traitHasAnyPermission;
    }

    /** Made by booking as a guest; its owner hasn't registered yet. */
    public const STATUS_PROVISIONAL = 'provisional';

    public const DEACTIVATED_MESSAGE = 'This account can\'t sign in. Ask your administrator.';

    protected static function booted(): void
    {
        static::created(function (self $user): void {
            $user->syncLegacyRoleToSpatieRole();
        });

        static::updated(function (self $user): void {
            if ($user->wasChanged('password')) {
                activity()->performedOn($user)->event(Activity::PASSWORD_CHANGED)->log("Password of user #{$user->user_id} changed");
            }

            if ($user->isDirty('role_id')) {
                $user->syncLegacyRoleToSpatieRole();
            }
        });
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logExcept(['password', 'last_login'])
            ->logOnlyDirty()
            ->dontSubmitEmptyLogs();
    }

    public function getActivityLabel(): string
    {
        return 'User';
    }

    protected $table = 'users';

    protected $primaryKey = 'user_id';

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'username',
        'first_name',
        'last_name',
        'email',
        'password',
        'role_id',
        'is_active',
        'status',
        'phone',
        'gender',
        'date_of_birth',
        'address',
        'profile_image',
        'last_login',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'google_id',
        'google_token',
        'google_refresh_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'last_login' => 'datetime',
            'two_factor_secret' => 'encrypted',
            'two_factor_recovery_codes' => 'encrypted:array',
            'two_factor_confirmed_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function passkeys(): HasMany
    {
        return $this->hasMany(Passkey::class, 'user_id', 'user_id');
    }

    /** Switched off by an administrator: can't sign in or keep a session. */
    public function isDeactivated(): bool
    {
        return $this->is_active === false;
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    /** Two-step sign-in with an authenticator app is on (App\Security\TwoFactor). */
    public function hasTwoFactor(): bool
    {
        return $this->two_factor_confirmed_at !== null && filled($this->two_factor_secret);
    }

    public function syncLegacyRoleToSpatieRole(): void
    {
        $roleName = $this->roleRelation?->role_name;
        if (! $roleName) {
            return;
        }

        $spatieRole = SpatieRole::firstOrCreate([
            'name' => $roleName,
            'guard_name' => 'web',
        ]);

        $permissionNames = Permissions::roleMap()[$roleName] ?? [];
        foreach ($permissionNames as $permissionName) {
            SpatiePermission::firstOrCreate([
                'name' => $permissionName,
                'guard_name' => 'web',
            ]);
        }

        $spatieRole->syncPermissions($permissionNames);

        if (! $this->hasRole($roleName)) {
            $this->assignRole($roleName);
        }
    }

    /**
     * Get the role relationship.
     */
    public function roleRelation()
    {
        return $this->belongsTo(Role::class, 'role_id', 'role_id');
    }

    /**
     * Get the role name attribute.
     */
    public function getRoleAttribute()
    {
        return $this->roleRelation?->role_name ?? 'patient';
    }

    /**
     * Admins inherit full access (matches sidebar + Permissions::roleMap).
     */
    public function hasPermissionTo($permission, $guardName = null): bool
    {
        if ($this->role === 'admin') {
            return true;
        }

        return $this->traitHasPermissionTo($permission, $guardName);
    }

    public function hasAnyPermission(...$permissions): bool
    {
        if ($this->role === 'admin') {
            return true;
        }

        return $this->traitHasAnyPermission(...$permissions);
    }

    /**
     * Append role to JSON serialization.
     */
    protected $appends = ['role', 'full_name'];

    /**
     * Get the user's full name.
     */
    public function getFullNameAttribute(): string
    {
        return trim(($this->first_name ?? '').' '.($this->last_name ?? ''));
    }

    /**
     * Get the staff associated with the user.
     */
    public function staff()
    {
        return $this->hasOne(Staff::class, 'user_id', 'user_id');
    }

    public function scopeSearch($query, $search)
    {
        if (empty($search)) {
            return $query;
        }

        return $query->where(function ($q) use ($search) {
            $q->where('first_name', 'like', "%{$search}%")
                ->orWhere('last_name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('username', 'like', "%{$search}%");
        });
    }
}
