<?php

declare(strict_types=1);

namespace App\Interop;

use RuntimeException;

/** A record-exchange step that cannot go ahead; the message is shown to staff. */
class ExchangeException extends RuntimeException {}
