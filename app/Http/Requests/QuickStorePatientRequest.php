<?php

namespace App\Http\Requests;

use App\Interop\NationalId;
use App\Rules\NationalIdRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class QuickStorePatientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'national_id_type' => ['nullable', 'required_with:national_id', Rule::in(array_keys(NationalId::TYPES))],
            'national_id' => ['nullable', 'string', 'max:32', new NationalIdRule],
            'first_name' => 'required|string|max:255',
            'last_name' => 'required|string|max:255',
            'email' => 'nullable|email|unique:users,email',
            'phone' => 'required|string|max:20',
            'date_of_birth' => 'required|date',
            'gender' => 'required|in:male,female,other',
            'emergency_name' => 'nullable|string|max:255',
            'emergency_contact' => 'nullable|string|max:20',
            'blood_group' => 'nullable|string|max:10',
        ];
    }
}
