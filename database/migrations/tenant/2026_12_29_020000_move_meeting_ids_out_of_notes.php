<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Calls confirmed earlier keep the address that was sent to the patient. */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('appointments')->whereNull('meeting_id')->where('notes', 'like', '%Meeting Link: %')
            ->select('appointment_id', 'notes')
            ->chunkById(200, function ($rows) {
                foreach ($rows as $row) {
                    if (preg_match_all('#Meeting Link: \S*/(tibu-[a-z0-9]{12})\b#', $row->notes, $found)) {
                        $id = end($found[1]);
                        if (DB::table('appointments')->where('meeting_id', $id)->doesntExist()) {
                            DB::table('appointments')->where('appointment_id', $row->appointment_id)->update(['meeting_id' => $id]);
                        }
                    }
                }
            }, 'appointment_id');
    }
};
