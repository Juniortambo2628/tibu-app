<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The telehealth payment email never said where to send the M-Pesa code, so
 * patients booked by staff had no way to do it. Adds the link and leaves the
 * facility's own wording alone.
 */
return new class extends Migration
{
    private const HTML = '<p>Then <a href="{{ payment_url }}">send us your M-Pesa code</a> within 15 minutes of booking, or the appointment is released.</p>';

    private const TEXT = 'Then send your M-Pesa code within 15 minutes of booking, or the appointment is released: {{ payment_url }}.';

    public function up(): void
    {
        if (! Schema::hasTable('mail_templates')) {
            return;
        }

        $templates = DB::table('mail_templates')->where('mailable', 'App\Mail\TelehealthPaymentNotification')->get();

        foreach ($templates as $template) {
            DB::table('mail_templates')->where('id', $template->id)->update([
                'html_template' => $this->with($template->html_template, self::HTML, '<h3>Step 2'),
                'text_template' => $this->with($template->text_template, self::TEXT.' ', 'After payment, sign consent'),
            ]);
        }
    }

    /** Before $before where the default wording is still there, otherwise at the end. */
    private function with(?string $body, string $link, string $before): ?string
    {
        if (! $body || str_contains($body, 'payment_url')) {
            return $body;
        }

        $at = strpos($body, $before);

        return $at === false ? rtrim($body).' '.trim($link) : substr_replace($body, $link, $at, 0);
    }

    public function down(): void
    {
        // The link stays: the facility may have edited around it.
    }
};
