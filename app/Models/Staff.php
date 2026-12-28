<?php

namespace App\Models;

use App\Traits\RecordsChanges;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Staff extends Model
{
    use HasFactory, RecordsChanges;

    protected $table = 'staff';

    protected $primaryKey = 'staff_id';

    protected $fillable = [
        'user_id',
        'employee_id',
        'specialization',
        'department',
        'department_id',
        'position',
        'license_number',
        'qualification',
        'join_date',
        'emergency_contact',
        'emergency_name',
    ];

    protected static function booted(): void
    {
        static::deleted(function (self $staff) {
            DoctorCalendar::where('staff_id', $staff->staff_id)->get()->each->delete();
            DoctorBusyTime::where('staff_id', $staff->staff_id)->delete();
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
    }

    public function departmentRelation()
    {
        return $this->belongsTo(Department::class, 'department_id', 'department_id');
    }

    public function appointments()
    {
        return $this->hasMany(Appointment::class, 'doctor_id', 'staff_id');
    }
}
