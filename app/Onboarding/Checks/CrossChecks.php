<?php

declare(strict_types=1);

namespace App\Onboarding\Checks;

use App\Onboarding\Parsers\QrFields;
use App\Onboarding\WizardOptions as O;
use Carbon\CarbonImmutable;

/**
 * Pre-verification cross-checks (Onboarding v2, phase 6). Pure: given the
 * wizard answers, each document's fields and expiry, and any duplicates
 * found elsewhere, it returns pass / warn / fail rows with an explanation.
 * The superadmin always decides; this only ranks and explains.
 */
final class CrossChecks
{
    public const PASS = 'pass';

    public const WARN = 'warn';

    public const FAIL = 'fail';

    public const MATCH = 0.9; // names at or above this are the same

    public const CLOSE = 0.75; // between CLOSE and MATCH: a warning

    /** @var list<array{group: string, check: string, status: string, message: string}> */
    private array $rows = [];

    /**
     * @param  array<string, mixed>  $request  wizard answers (facility_name, county, level, ownership, facility_type, beds_band, contact_name)
     * @param  array<string, array{fields: array<string, mixed>, expires_on: ?string}>  $documents  by type; fields are plain values
     * @param  list<string>  $missingConditional  conditional licences the services need but that aren't uploaded
     * @param  array<string, string>  $duplicates  "what" => which other facility already uses it
     */
    public static function run(array $request, array $documents, array $missingConditional, array $duplicates, CarbonImmutable $today): array
    {
        $checks = new self;
        $checks->entity($documents);
        $checks->licence($request, $documents['kmpdc_licence'] ?? null, $today);
        $checks->people($request, $documents);
        $checks->validity($documents, $today);
        $checks->services($missingConditional);
        $checks->duplicates($duplicates);
        $checks->qr($documents);

        return ['overall' => self::overall($checks->rows), 'rows' => $checks->rows];
    }

    /** ready, attention or failed. */
    public static function overall(array $rows): string
    {
        $statuses = array_column($rows, 'status');

        return in_array(self::FAIL, $statuses, true) ? 'failed' : (in_array(self::WARN, $statuses, true) ? 'attention' : 'ready');
    }

    private function add(string $group, string $check, string $status, string $message): void
    {
        $this->rows[] = compact('group', 'check', 'status', 'message');
    }

    private function nameCheck(string $group, string $check, ?string $a, ?string $b, string $what): void
    {
        $score = Names::similarity($a, $b);
        $status = $score >= self::MATCH ? self::PASS : ($score >= self::CLOSE ? self::WARN : self::FAIL);
        $this->add($group, $check, $status, $status === self::PASS
            ? "{$what}: names match."
            : "{$what}: “{$a}” vs “{$b}” (".round($score * 100).'% alike).');
    }

    /** The same company on every document. */
    private function entity(array $docs): void
    {
        $names = array_filter([
            'Incorporation certificate' => $docs['business_reg']['fields']['company_name'] ?? null,
            'CR12' => $docs['cr12']['fields']['company_name'] ?? null,
            'KRA PIN certificate' => $docs['kra_pin']['fields']['taxpayer_name'] ?? null,
            'ODPC certificate' => $docs['odpc_cert']['fields']['organisation_name'] ?? null,
            'County permit' => $docs['county_permit']['fields']['business_name'] ?? null,
        ]);
        if (count($names) >= 2) {
            $firstLabel = array_key_first($names);
            foreach (array_slice($names, 1, null, true) as $label => $name) {
                $this->nameCheck('Same entity', 'entity_name', $names[$firstLabel], $name, "{$firstLabel} vs {$label}");
            }
        }

        $inc = self::upper($docs['business_reg']['fields']['company_number'] ?? null);
        $cr12 = self::upper($docs['cr12']['fields']['company_number'] ?? null);
        if ($inc && $cr12) {
            if ($inc === $cr12) {
                $this->add('Same entity', 'company_number', self::PASS, "Company number {$inc} matches the CR12.");
            } elseif (str_starts_with($cr12, 'CPR/') && str_starts_with($inc, 'C.')) {
                $this->add('Same entity', 'company_number', self::WARN, "The certificate ({$inc}) and the CR12 ({$cr12}) use different numbering eras; check they are the same company.");
            } else {
                $this->add('Same entity', 'company_number', self::FAIL, "Company number differs: certificate {$inc}, CR12 {$cr12}.");
            }
        }

        $permitPin = self::upper($docs['county_permit']['fields']['kra_pin'] ?? null);
        $pin = self::upper($docs['kra_pin']['fields']['pin'] ?? null);
        if ($permitPin && $pin) {
            $this->add('Same entity', 'kra_pin', $permitPin === $pin ? self::PASS : self::FAIL,
                $permitPin === $pin ? "KRA PIN {$pin} matches the permit." : "KRA PIN differs: certificate {$pin}, permit {$permitPin}.");
        }
    }

    /** The KMPDC licence against the Get Started answers. */
    private function licence(array $request, ?array $doc, CarbonImmutable $today): void
    {
        if (! $doc) {
            return;
        }
        $f = $doc['fields'];
        $group = 'KMPDC licence';

        if (! empty($f['institution_name'])) {
            $this->nameCheck($group, 'licence_name', $f['institution_name'], $request['facility_name'] ?? '', 'Licence vs facility name');
        }
        if (! empty($f['county']) && ! empty($request['county'])) {
            $same = strcasecmp(trim($f['county']), trim($request['county'])) === 0;
            $this->add($group, 'licence_county', $same ? self::PASS : self::FAIL,
                $same ? 'County matches.' : "Licensed for {$f['county']}, but the facility said {$request['county']}.");
        }
        if (! empty($f['level']) && ! empty($request['level'])) {
            $same = substr((string) $f['level'], 0, 1) === substr((string) $request['level'], 0, 1);
            $this->add($group, 'licence_level', $same ? self::PASS : self::FAIL,
                $same ? "Level {$f['level']} matches." : "Licensed as level {$f['level']}, but the facility said level {$request['level']}.");
        }
        if (! empty($f['ownership_class']) && ! empty($request['ownership'])) {
            $class = self::ownership((string) $f['ownership_class']);
            $same = $class === null || in_array($request['ownership'], $class, true);
            $this->add($group, 'licence_ownership', $same ? self::PASS : self::FAIL,
                $same ? 'Ownership matches.' : "Licensed as {$f['ownership_class']}, but the facility said ".O::label(O::OWNERSHIP, $request['ownership']).'.');
        }
        if (isset($f['max_inpatients']) && $f['max_inpatients'] !== '' && ! empty($request['beds_band'])) {
            $licensed = (int) $f['max_inpatients'];
            $noBeds = $request['beds_band'] === 'none';
            $consistent = $noBeds ? $licensed === 0 : $licensed > 0;
            $this->add($group, 'licence_inpatients', $consistent ? self::PASS : self::WARN, $consistent
                ? 'In-patient numbers are consistent.'
                : "Licensed for {$licensed} in-patients, but the facility said beds: ".O::label(O::BEDS, $request['beds_band']).'.');
        }
        if (! empty($doc['expires_on'])) {
            $year = (int) substr($doc['expires_on'], 0, 4);
            $current = $year === $today->year;
            $this->add($group, 'licence_year', $current ? self::PASS : self::FAIL,
                $current ? "This year's licence ({$year})." : "The licence is for {$year}, not {$today->year}. Ask for the current licence.");
        }
        if (! empty($f['facility_type']) && ! empty($request['facility_type'])) {
            $matched = O::matchType((string) $f['facility_type']);
            $same = $matched === null || $matched === $request['facility_type'];
            $this->add($group, 'licence_type', $same ? self::PASS : self::WARN, $same
                ? 'Facility type is consistent.'
                : "Licensed to operate as {$f['facility_type']}, but the facility chose ".O::label(O::facilityTypes(), $request['facility_type']).'.');
        }
    }

    /** The applicant is a director (CR12 prints no IDs, so by name), or is authorised by letter. */
    private function people(array $request, array $docs): void
    {
        $group = 'People';
        $applicant = $docs['director_id']['fields']['full_name'] ?? ($request['contact_name'] ?? null);
        $directors = $docs['cr12']['fields']['directors'] ?? null;

        if ($applicant && is_array($directors) && $directors !== []) {
            $best = max(array_map(fn ($d) => Names::similarity($applicant, $d), $directors));
            if ($best >= self::MATCH) {
                $this->add($group, 'applicant_director', self::PASS, "{$applicant} is a director on the CR12.");
            } elseif (isset($docs['authorisation_letter'])) {
                $this->add($group, 'applicant_director', self::WARN, "{$applicant} isn't a CR12 director; check the authorisation letter names them and is signed by a director.");
            } else {
                $this->add($group, 'applicant_director', self::FAIL, "{$applicant} isn't a director on the CR12 and there is no authorisation letter.");
            }
        }

        $id = trim((string) ($docs['director_id']['fields']['id_number'] ?? ''));
        if ($id !== '') {
            $valid = (bool) preg_match('/^(\d{7,8}|[A-Z]{1,2}\d{6,8})$/', strtoupper($id));
            $this->add($group, 'id_format', $valid ? self::PASS : self::WARN,
                $valid ? 'ID or passport number has a valid format.' : "“{$id}” doesn't look like a Kenyan ID (7-8 digits) or passport number.");
        }
    }

    /** Expiry dates, and the CR12's six-month freshness. */
    private function validity(array $docs, CarbonImmutable $today): void
    {
        $group = 'Validity';
        if ($searched = $docs['cr12']['fields']['search_date'] ?? null) {
            $fresh = CarbonImmutable::parse($searched)->greaterThanOrEqualTo($today->subMonths(6));
            $this->add($group, 'cr12_fresh', $fresh ? self::PASS : self::FAIL,
                $fresh ? 'The CR12 is less than 6 months old.' : "The CR12 search is from {$searched}; it must be under 6 months old.");
        }

        foreach ($docs as $type => $doc) {
            if (empty($doc['expires_on']) || $type === 'kmpdc_licence') {
                continue; // the licence's year is checked above
            }
            $expires = CarbonImmutable::parse($doc['expires_on']);
            $label = $doc['label'] ?? $type;
            if ($expires->lessThan($today)) {
                $this->add($group, "expiry_{$type}", self::FAIL, "{$label} expired on {$expires->toDateString()}.");
            } elseif ($expires->lessThan($today->addDays(30))) {
                $this->add($group, "expiry_{$type}", self::WARN, "{$label} expires on {$expires->toDateString()}, within 30 days.");
            } else {
                $this->add($group, "expiry_{$type}", self::PASS, "{$label} is valid until {$expires->toDateString()}.");
            }
        }
    }

    private function services(array $missing): void
    {
        foreach ($missing as $label) {
            $this->add('Services and licences', 'service_licence', self::FAIL, "{$label} is needed for the services offered but isn't uploaded.");
        }
    }

    private function duplicates(array $duplicates): void
    {
        foreach ($duplicates as $what => $where) {
            $this->add('Duplicates', 'duplicate', self::FAIL, "{$what} is already used by {$where}.");
        }
    }

    /**
     * QR codes against the printed values (addendum §8). A mismatch is a
     * warning: the reviewer looks, it isn't proof of a fake. Only compared
     * when both sides were read.
     */
    private function qr(array $docs): void
    {
        $group = 'QR codes';

        $kmpdc = $docs['kmpdc_licence']['fields'] ?? [];
        if (! empty($kmpdc['qr_host'])) {
            $ok = in_array($kmpdc['qr_host'], QrFields::KMPDC_HOSTS, true) && ($kmpdc['qr_type'] ?? null) === 'facility_licence';
            $this->add($group, 'qr_kmpdc', $ok ? self::PASS : self::WARN, $ok
                ? 'The licence QR links to the KMPDC portal as a facility licence.'
                : "The licence QR links to {$kmpdc['qr_host']} as “".($kmpdc['qr_type'] ?? 'unknown')."”, not a KMPDC facility licence.");
        }

        $odpc = $docs['odpc_cert']['fields'] ?? [];
        if (! empty($odpc['qr_name']) && ! empty($odpc['organisation_name'])) {
            $same = Names::similarity($odpc['qr_name'], $odpc['organisation_name']) >= self::MATCH;
            $this->add($group, 'qr_odpc_name', $same ? self::PASS : self::WARN, $same
                ? 'The ODPC QR names the same organisation.'
                : "The ODPC QR says “{$odpc['qr_name']}”, the certificate “{$odpc['organisation_name']}”.");
        }
        if (! empty($odpc['qr_expiry']) && ! empty($odpc['valid_to'])) {
            $same = $odpc['qr_expiry'] === $odpc['valid_to'];
            $this->add($group, 'qr_odpc_expiry', $same ? self::PASS : self::WARN, $same
                ? 'The ODPC QR has the same expiry date.'
                : "The ODPC QR expires {$odpc['qr_expiry']}, the certificate {$odpc['valid_to']}.");
        }
        if (! empty($odpc['qr_category']) && ! empty($odpc['role'])) {
            $same = strcasecmp(trim($odpc['qr_category']), trim($odpc['role'])) === 0;
            $this->add($group, 'qr_odpc_category', $same ? self::PASS : self::WARN, $same
                ? "The ODPC QR has the same category ({$odpc['role']})."
                : "The ODPC QR says {$odpc['qr_category']}, the certificate {$odpc['role']}.");
        }

        $permit = $docs['county_permit']['fields'] ?? [];
        if (! empty($permit['qr_number']) && ! empty($permit['permit_no'])) {
            $same = self::idKey($permit['qr_number']) === self::idKey($permit['permit_no']);
            $this->add($group, 'qr_permit', $same ? self::PASS : self::WARN, $same
                ? "The permit QR has the same number ({$permit['qr_number']})."
                : "The permit QR says {$permit['qr_number']}, but the printed number is {$permit['permit_no']}.");
        }
    }

    /** An ID compared as OCR reads it: case, spacing and dashes ignored, O read as 0. */
    private static function idKey(mixed $value): string
    {
        return str_replace('O', '0', preg_replace('/[^A-Z0-9]/', '', strtoupper((string) $value)));
    }

    /** @return list<string>|null wizard ownership keys a licence class allows; null if unknown */
    private static function ownership(string $class): ?array
    {
        return match (strtoupper(trim($class))) {
            'PRIVATE' => ['private'],
            'FAITH', 'FBO', 'MISSION' => ['faith_based'],
            'NGO' => ['ngo'],
            'PUBLIC', 'GOVERNMENT', 'GOK' => ['county_government', 'national_government'],
            default => null,
        };
    }

    private static function upper(mixed $value): ?string
    {
        $value = is_string($value) ? strtoupper(preg_replace('/\s+/', '', $value)) : null;

        return $value === '' ? null : $value;
    }
}
