<?php

declare(strict_types=1);

namespace App\Calendar;

use RuntimeException;

/** Why a doctor's calendar could not be read, in words for the doctor. */
class CalendarProblem extends RuntimeException {}
