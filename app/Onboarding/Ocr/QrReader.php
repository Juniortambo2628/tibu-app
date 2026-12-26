<?php

declare(strict_types=1);

namespace App\Onboarding\Ocr;

use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * Decodes QR codes on a document page (Onboarding v2, phase 4 step 2) with
 * zbarimg (apt install zbar-tools: a few hundred KB, no OpenCV). It reads the
 * cleaned-up, upscaled page the OCR uses; at the samples' own size it missed
 * three of six codes, upscaled it reads all six.
 *
 * Best effort: a missing binary or an unreadable code returns no payloads and
 * never stops the text from being read.
 */
class QrReader
{
    /** zbarimg's exit code when the image has no code in it. */
    private const NONE_FOUND = 4;

    /** @return list<string> the payload of every QR code found, in order */
    public function read(string $image): array
    {
        $binary = (string) config('onboarding.ocr.zbarimg');
        if ($binary === '') {
            return [];
        }

        try {
            $process = new Process([$binary, '--quiet', '--xml', '-Sdisable', '-Sqrcode.enable', $image]);
            $process->setTimeout((float) config('onboarding.ocr.timeout'));
            $process->run();
        } catch (Throwable $e) {
            Log::warning('onboarding.qr: '.$e->getMessage());

            return [];
        }

        if ($process->getExitCode() === self::NONE_FOUND) {
            return [];
        }
        if (! $process->isSuccessful()) {
            Log::warning('onboarding.qr: '.trim($process->getErrorOutput() ?: (string) $process->getExitCodeText()));

            return [];
        }

        return self::parseXml($process->getOutput());
    }

    /** @return list<string> */
    public static function parseXml(string $xml): array
    {
        preg_match_all('#<symbol[^>]*>.*?<data(?:\s+format=[\'"](\w+)[\'"])?><!\[CDATA\[(.*?)\]\]></data>#s', $xml, $matches, PREG_SET_ORDER);

        $payloads = [];
        foreach ($matches as [, $format, $data]) {
            $data = $format === 'base64' ? (string) base64_decode($data, true) : $data;
            $data = trim($data);
            if ($data !== '' && ! in_array($data, $payloads, true)) {
                $payloads[] = $data;
            }
        }

        return $payloads;
    }
}
