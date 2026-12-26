<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateInvoiceRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            // Never "paid": only a recorded payment makes an invoice paid.
            'status' => 'sometimes|in:pending,cancelled,overdue',
            'payment_method' => 'sometimes|nullable|string|max:50',
        ];
    }

    public function messages(): array
    {
        return ['status.in' => 'Record a payment to mark an invoice as paid.'];
    }
}
