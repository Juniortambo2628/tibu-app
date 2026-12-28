<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

/** The staff an alert is for: those whose job it is, and the people it concerns. */
final class StaffAlert
{
    /**
     * @param  list<string>  $roles
     * @param  list<int|null>  $userIds
     */
    private function __construct(private array $roles, private array $userIds, public readonly bool $byEmail) {}

    /** In Tibu only. */
    public static function to(string|array $roles, ?int ...$userIds): self
    {
        return new self((array) $roles, $userIds, false);
    }

    /** By email too, for what comes from outside while nobody may be looking. */
    public static function urgent(string|array $roles, ?int ...$userIds): self
    {
        return new self((array) $roles, $userIds, true);
    }

    /** @return Collection<int, User> */
    public function users(): Collection
    {
        $staff = $this->roles === [] ? new Collection : self::holding($this->roles);
        // A job nobody holds falls to the administrators.
        if ($this->roles !== [] && $staff->isEmpty()) {
            $staff = self::holding(['admin']);
        }

        return $staff->merge(User::active()->whereIn('user_id', array_filter($this->userIds))->get())->unique('user_id')->values();
    }

    private static function holding(array $roles): Collection
    {
        return User::active()->whereHas('roleRelation', fn ($q) => $q->whereIn('role_name', $roles))->get();
    }
}
