<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Models\FacilityDocument;
use App\Onboarding\Ocr\TextExtractor;
use App\Onboarding\Ocr\UnreadableDocument;
use App\Onboarding\Parsers\QrFields;
use App\Onboarding\Parsers\Registry;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Reads an uploaded verification document (Onboarding v2, phase 4): text
 * (pdftotext or OCR), then the fields for its type, plus what its QR codes
 * say (stored as qr_* fields, source "qr"). The single queue worker
 * runs these one at a time, so OCR never competes with itself for memory.
 */
class ExtractDocument implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 1;

    public int $timeout = 300;

    public function __construct(public readonly int $documentId) {}

    public function handle(TextExtractor $extractor): void
    {
        $doc = FacilityDocument::find($this->documentId);
        if (! $doc || ! in_array($doc->status, [FacilityDocument::UPLOADED, FacilityDocument::PROCESSING], true)) {
            return; // replaced, removed or already reviewed
        }
        $doc->update(['status' => FacilityDocument::PROCESSING]);

        try {
            $read = $extractor->extract(Storage::disk(FacilityDocument::DISK)->path($doc->path), $doc->mime);
        } catch (UnreadableDocument $e) {
            $doc->update(['status' => FacilityDocument::UPLOADED, 'extraction' => ['error' => $e->getMessage()]]);

            return;
        } catch (Throwable $e) {
            report($e);
            $doc->update(['status' => FacilityDocument::UPLOADED, 'extraction' => ['error' => 'Reading failed. A reviewer will check it by eye.']]);

            return;
        }

        $result = Registry::for($doc->type)->parse($read['text']);
        $qr = QrFields::read($doc->type, $read['qr'] ?? []);
        $source = $read['source'];
        $fields = [
            ...array_map(fn ($f) => [...$f, 'source' => $source], $result->fields),
            ...array_map(fn ($f) => [...$f, 'source' => 'qr'], $qr->fields),
        ];
        // A QR can spot the wrong document even when the text couldn't be read.
        $wrongDocument = $result->wrongDocument ?? $qr->wrongDocument;
        $meta = [...collect($read)->except(['text', 'qr'])->all(), 'qr' => count($read['qr'] ?? [])];

        Log::info('onboarding.extract', ['document' => $doc->id, 'type' => $doc->type, ...$meta, 'fields' => count($fields)]);

        $doc->update([
            'status' => $wrongDocument ? FacilityDocument::REJECTED : FacilityDocument::EXTRACTED,
            'reject_reason' => $wrongDocument,
            'fields' => $fields,
            'expires_on' => $result->expiresOn?->toDateString(),
            'extraction' => [...$meta, 'manual' => $result->manual],
            'text' => mb_substr($read['text'], 0, 20000),
        ]);
    }
}
