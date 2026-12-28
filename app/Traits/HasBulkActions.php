<?php

namespace App\Traits;

use App\Services\ActivityLogger;
use App\Services\StaffAlert;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

trait HasBulkActions
{
    /**
     * Handle a bulk action request.
     *
     * Override bulkActionMap() to define allowed actions and their handlers.
     * Each handler receives ($ids, $count) and must return a response.
     */
    public function bulkAction(Request $request)
    {
        $map = $this->bulkActionMap();

        $validated = $request->validate([
            'action' => 'required|string|in:'.implode(',', array_keys($map)),
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $ids = $validated['ids'];
        $action = $validated['action'];
        $count = count($ids);

        return $map[$action]($ids, $count);
    }

    /**
     * Update records by primary key, each through its model, so the audit
     * log records every one.
     *
     * @param  string  $model  FQCN of the model
     * @param  string  $primaryKey  Column name of the primary key
     * @param  array  $attributes  Attributes to set
     * @param  array  $ids  IDs to update
     * @return int Number of updated rows
     */
    protected function bulkUpdate(string $model, string $primaryKey, array $attributes, array $ids): int
    {
        return DB::transaction(fn () => $model::whereIn($primaryKey, $ids)->lockForUpdate()->get()
            ->each(fn (Model $item) => $item->update($attributes))->count());
    }

    /**
     * Delete the records that may be removed and keep the rest. Each goes
     * through its model, so the activity log records who deleted what.
     *
     * @param  class-string<Model>  $model
     * @param  callable  $mayRemove  Closure($item): bool
     * @param  string  $noun  Singular, e.g. "consultation"
     * @param  string  $why  Why the others were kept
     */
    protected function bulkRemove(string $model, array $ids, callable $mayRemove, string $noun, string $why): RedirectResponse
    {
        $items = $model::whereKey($ids)->get();
        $removable = $items->filter($mayRemove);
        $removable->each->delete();

        $deleted = $removable->count();
        $kept = $items->count() - $deleted;
        $message = trim("{$deleted} {$noun}(s) deleted.".($kept > 0 ? " {$kept} kept: {$why}" : ''));

        return redirect()->back()->with($deleted > 0 ? 'success' : 'error', $message);
    }

    /**
     * Process items with a foreach loop, applying a guard check and optional logging.
     *
     * @param  string  $model  FQCN of the model
     * @param  string  $primaryKey  Column name of the primary key
     * @param  array  $ids  IDs to process
     * @param  callable  $guard  Closure($item): bool — returns true if item should be processed
     * @param  callable  $updater  Closure($item): array — returns attributes to update
     * @param  string|null  $module  ActivityLogger module
     * @param  string|null  $action  ActivityLogger description prefix
     * @param  callable|null  $notifyIds  Closure($item): array — returns user IDs to notify
     * @param  StaffAlert|callable|null  $staff  Staff to tell, or Closure($item): StaffAlert
     * @return int Number of processed items
     */
    protected function bulkProcessWithLog(
        string $model,
        string $primaryKey,
        array $ids,
        callable $guard,
        callable $updater,
        ?string $module = null,
        ?string $action = null,
        ?callable $notifyIds = null,
        StaffAlert|callable|null $staff = null
    ): int {
        $items = $model::whereIn($primaryKey, $ids)->get();
        $count = 0;

        foreach ($items as $item) {
            if (! $guard($item)) {
                continue;
            }

            $item->update($updater($item));
            $count++;

            if ($module && $action) {
                $description = "{$action} #{$item->{$primaryKey}}";
                $properties = [$primaryKey => $item->{$primaryKey}];

                ActivityLogger::log(
                    $module,
                    $description,
                    $properties,
                    Auth::user(),
                    $item,
                    $notifyIds ? $notifyIds($item) : [],
                    is_callable($staff) ? $staff($item) : $staff
                );
            }
        }

        return $count;
    }

    /**
     * Redirect back with a success or error message.
     */
    protected function bulkRedirect(int $count, string $noun, bool $success = true): RedirectResponse
    {
        $message = "{$count} {$noun}(".($count !== 1 ? 's' : '').') '
            .($success ? 'processed.' : 'failed.');

        return redirect()->back()->with($success ? 'success' : 'error', $message);
    }
}
