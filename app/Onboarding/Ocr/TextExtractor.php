<?php

declare(strict_types=1);

namespace App\Onboarding\Ocr;

use Symfony\Component\Process\Process;

/**
 * Turns an uploaded document into text (Onboarding v2, phase 4):
 *
 * 1. PDFs with a text layer: pdftotext (instant, exact).
 * 2. Scanned PDFs: pdftoppm renders the first pages, then OCR.
 * 3. Photos and scans: cleaned up (flattened, greyscale, upscaled to about
 *    2400 px wide, which matters a lot for small phone shots), then OCR.
 *
 * QR codes on each page are decoded too (QrReader), from the same cleaned-up
 * images; for a PDF with a text layer the first page is rendered just for that.
 *
 * The OCR engine comes from config('onboarding.ocr.engine'): tesseract
 * (default, small) or paddle (better on photos, needs 1-2 GB). Each run's
 * duration and peak memory are returned so the VPS can be sized from real
 * numbers.
 */
class TextExtractor
{
    /** PDFs with less text than this are treated as scans. */
    private const MIN_PDF_TEXT = 40;

    public function __construct(private readonly QrReader $qr) {}

    /** @return array{text: string, source: string, engine: ?string, pages: int, ms: int, peak_kb: ?int, qr: list<string>} */
    public function extract(string $path, string $mime): array
    {
        $started = hrtime(true);
        $peak = null;

        if ($mime === 'application/pdf') {
            $text = $this->run([config('onboarding.ocr.pdftotext'), '-layout', '-l', (string) config('onboarding.ocr.max_pages'), $path, '-'], $peak);
            if (strlen(trim($text)) >= self::MIN_PDF_TEXT) {
                return $this->result($text, 'pdf_text', null, 1, $started, $peak, $this->pdfQr($path, $peak));
            }
            $images = $this->rasterise($path, $peak);
        } elseif (in_array($mime, ['image/jpeg', 'image/png'], true)) {
            $images = [$this->prepare($path)];
        } else {
            throw new UnreadableDocument('This file type (for example HEIC) can\'t be read automatically yet.');
        }

        try {
            $pages = [];
            $qr = [];
            foreach ($images as $image) {
                $pages[] = $this->ocr($image, $peak);
                $qr = [...$qr, ...$this->qr->read($image)];
            }
            $text = implode("\n\f\n", $pages);
        } finally {
            array_map(fn ($image) => @unlink($image), $images);
        }

        return $this->result($text, 'ocr', $this->engine(), count($images), $started, $peak, array_values(array_unique($qr)));
    }

    /**
     * QR codes in a PDF with a text layer: render the first page only for
     * them. Best effort, like the QR reading itself.
     *
     * @return list<string>
     */
    private function pdfQr(string $pdf, ?int &$peak): array
    {
        if ((string) config('onboarding.ocr.zbarimg') === '') {
            return [];
        }
        try {
            $pages = $this->rasterise($pdf, $peak, 1);
        } catch (UnreadableDocument) {
            return [];
        }
        try {
            return $this->qr->read($pages[0]);
        } finally {
            array_map(fn ($page) => @unlink($page), $pages);
        }
    }

    public function engine(): string
    {
        return config('onboarding.ocr.engine') === 'paddle' ? 'paddle' : 'tesseract';
    }

    /** Flatten onto white, greyscale and upscale small images; returns a temporary PNG. */
    public function prepare(string $path): string
    {
        $source = @imagecreatefromstring((string) file_get_contents($path));
        if ($source === false) {
            throw new UnreadableDocument('The image could not be opened.');
        }
        $width = imagesx($source);
        $height = imagesy($source);
        $scale = max(1, min(4, 2400 / max(1, $width)));
        $newWidth = (int) round($width * $scale);
        $newHeight = (int) round($height * $scale);

        $image = imagecreatetruecolor($newWidth, $newHeight);
        imagefill($image, 0, 0, imagecolorallocate($image, 255, 255, 255));
        imagecopyresampled($image, $source, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
        imagefilter($image, IMG_FILTER_GRAYSCALE);
        imagefilter($image, IMG_FILTER_CONTRAST, -20);

        $out = tempnam(sys_get_temp_dir(), 'ocr').'.png';
        imagepng($image, $out);
        imagedestroy($image);
        imagedestroy($source);

        return $out;
    }

    /** @return list<string> one temporary PNG per page */
    private function rasterise(string $pdf, ?int &$peak, ?int $maxPages = null): array
    {
        $prefix = tempnam(sys_get_temp_dir(), 'pdf');
        $this->run([config('onboarding.ocr.pdftoppm'), '-r', '200', '-png', '-gray', '-l', (string) ($maxPages ?? config('onboarding.ocr.max_pages')), $pdf, $prefix], $peak);
        $pages = glob($prefix.'-*.png') ?: [];
        @unlink($prefix);
        if ($pages === []) {
            throw new UnreadableDocument('The PDF has no readable pages.');
        }
        sort($pages);

        return $pages;
    }

    private function ocr(string $image, ?int &$peak): string
    {
        if ($this->engine() === 'paddle') {
            $command = str_replace('{input}', escapeshellarg($image), (string) config('onboarding.ocr.paddle.command'));

            return $this->run(Process::fromShellCommandline($command), $peak);
        }

        return $this->run([
            config('onboarding.ocr.tesseract.binary'), $image, 'stdout',
            '-l', config('onboarding.ocr.tesseract.language'), '--psm', '3',
        ], $peak);
    }

    /**
     * Run a command and return its output; tracks the highest peak memory
     * (VmHWM, in KB) any child reached.
     */
    private function run(array|Process $command, ?int &$peak): string
    {
        $process = $command instanceof Process ? $command : new Process($command);
        $process->setTimeout((float) config('onboarding.ocr.timeout'));
        $process->start();
        while ($process->isRunning()) {
            $peak = max($peak ?? 0, $this->peakKb($process->getPid()) ?? 0) ?: $peak;
            usleep(50_000);
        }
        // Too quick to sample: fall back to the largest child this worker has run.
        $peak ??= (getrusage(1)['ru_maxrss'] ?? null) ?: null;
        if (! $process->isSuccessful()) {
            throw new UnreadableDocument('Reading failed: '.trim($process->getErrorOutput() ?: (string) $process->getExitCodeText()));
        }

        return $process->getOutput();
    }

    private function peakKb(?int $pid): ?int
    {
        $status = $pid ? @file_get_contents("/proc/{$pid}/status") : false;

        return $status && preg_match('/^VmHWM:\s+(\d+)\s+kB/m', $status, $m) ? (int) $m[1] : null;
    }

    private function result(string $text, string $source, ?string $engine, int $pages, int $started, ?int $peak, array $qr = []): array
    {
        return [
            'qr' => $qr,
            'text' => $text,
            'source' => $source,
            'engine' => $engine,
            'pages' => $pages,
            'ms' => (int) ((hrtime(true) - $started) / 1_000_000),
            'peak_kb' => $peak,
        ];
    }
}
