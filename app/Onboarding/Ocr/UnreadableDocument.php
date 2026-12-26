<?php

declare(strict_types=1);

namespace App\Onboarding\Ocr;

use RuntimeException;

/** The file couldn't be turned into text; the reviewer reads it by eye. */
final class UnreadableDocument extends RuntimeException {}
