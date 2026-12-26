<?php

namespace App\Services;

use App\Models\Patient;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class PatientRegistrationService
{
    public static function register(array $data): array
    {
        $safeFirstName = substr(str_replace(' ', '', $data['first_name']), 0, 30);
        $safeLastName = substr(str_replace(' ', '', $data['last_name']), 0, 30);
        $email = $data['email'] ?? strtolower(substr($safeFirstName.'.'.$safeLastName.'.'.rand(1000, 9999), 0, 180).'@no-email.invalid');
        $username = strtolower(substr($safeFirstName.'.'.$safeLastName.'.'.rand(1000, 9999), 0, 191));

        $user = User::create([
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'email' => $email,
            'phone' => $data['phone'],
            'username' => $username,
            'password' => Hash::make(Str::random(12)),
            'role_id' => Role::idFromName('patient'),
            'is_active' => true,
            'gender' => $data['gender'],
            'date_of_birth' => $data['date_of_birth'],
            'address' => $data['address'] ?? null,
        ]);
        // Made by staff, who have the patient in front of them.
        $user->markEmailAsVerified();

        $patient = Patient::create([
            'user_id' => $user->user_id,
            'date_of_birth' => $data['date_of_birth'],
            'gender' => $data['gender'],
            'address' => $data['address'] ?? null,
            'blood_group' => $data['blood_group'] ?? null,
            'height' => $data['height'] ?? null,
            'weight' => $data['weight'] ?? null,
            'allergies' => $data['allergies'] ?? null,
            'chronic_diseases' => $data['chronic_diseases'] ?? null,
            'marital_status' => $data['marital_status'] ?? null,
            'occupation' => $data['occupation'] ?? null,
            'insurance_provider' => $data['insurance_provider'] ?? null,
            'insurance_id' => $data['insurance_id'] ?? null,
            'emergency_name' => $data['emergency_name'] ?? null,
            'emergency_contact' => $data['emergency_contact'] ?? null,
            'national_id_type' => $data['national_id_type'] ?? null,
            'national_id' => $data['national_id'] ?? null,
            'patient_number' => Patient::generateNumber($user->user_id),
        ]);

        return ['user' => $user, 'patient' => $patient];
    }

    public static function quickRegister(array $data): array
    {
        $safeFirstName = str_replace(' ', '', $data['first_name']);
        $safeLastName = str_replace(' ', '', $data['last_name']);
        $email = $data['email'] ?? strtolower($safeFirstName.'.'.$safeLastName.'.'.time().'@no-email.invalid');

        $user = User::create([
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'email' => $email,
            'phone' => $data['phone'],
            'username' => strtolower($safeFirstName.'.'.$safeLastName.'.'.time()),
            'password' => Hash::make(Str::random(12)),
            'role_id' => Role::idFromName('patient'),
            'is_active' => true,
        ]);
        // Made by staff, who have the patient in front of them.
        $user->markEmailAsVerified();

        $patient = Patient::create([
            'user_id' => $user->user_id,
            'date_of_birth' => $data['date_of_birth'],
            'gender' => $data['gender'],
            'emergency_name' => $data['emergency_name'] ?? null,
            'emergency_contact' => $data['emergency_contact'] ?? null,
            'blood_group' => $data['blood_group'] ?? null,
            'national_id_type' => $data['national_id_type'] ?? null,
            'national_id' => $data['national_id'] ?? null,
            'patient_number' => Patient::generateNumber($user->user_id),
        ]);

        return ['user' => $user, 'patient' => $patient];
    }
}
