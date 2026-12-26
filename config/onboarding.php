<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Onboarding v2: reading uploaded documents (phase 4)
|--------------------------------------------------------------------------
|
| PDFs with a text layer are read with pdftotext. Scans and photos go to the
| OCR engine. Tesseract is the default: it needs about 200-300 MB while it
| runs, which suits a 2 GB VPS. PaddleOCR reads photos better but needs 1-2 GB
| free; switch to it after a RAM upgrade. QR codes are decoded with zbarimg.
| Server packages:
|   apt install tesseract-ocr poppler-utils zbar-tools
|
*/

return [
    'ocr' => [
        'engine' => env('ONBOARDING_OCR_ENGINE', 'tesseract'), // tesseract | paddle

        'tesseract' => [
            'binary' => env('ONBOARDING_TESSERACT_BIN', 'tesseract'),
            'language' => env('ONBOARDING_TESSERACT_LANG', 'eng'),
        ],

        // A command that prints the recognised text of {input} to stdout,
        // e.g. a small Python script around PaddleOCR.
        'paddle' => [
            'command' => env('ONBOARDING_PADDLE_COMMAND', 'paddleocr-text {input}'),
        ],

        'pdftotext' => env('ONBOARDING_PDFTOTEXT_BIN', 'pdftotext'),
        'pdftoppm' => env('ONBOARDING_PDFTOPPM_BIN', 'pdftoppm'),

        // QR decoding; set to an empty string to turn it off.
        'zbarimg' => env('ONBOARDING_ZBARIMG_BIN', 'zbarimg'),

        // Seconds one engine run may take before it is stopped.
        'timeout' => (int) env('ONBOARDING_OCR_TIMEOUT', 120),

        // Only the first pages are read; licences and certificates are short.
        'max_pages' => 3,
    ],
];
