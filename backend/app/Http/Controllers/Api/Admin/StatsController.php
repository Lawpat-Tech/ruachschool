<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Registration;
use App\Models\Testimony;
use App\Models\User;

class StatsController extends Controller
{
    public function __invoke()
    {
        $students = User::role('student');
        return [
            'students' => (clone $students)->count(),
            'online' => (clone $students)->where('attendance_mode', 'online')->count(),
            'onsite' => (clone $students)->where('attendance_mode', 'onsite')->count(),
            'countries' => (clone $students)->whereNotNull('country')->distinct()->count('country'),
            'unassigned' => (clone $students)->whereNull('pastor_id')->count(),
            'pending_transfers' => Registration::where('status', 'awaiting_confirmation')->count(),
            'paid_total' => (int) Registration::where('status', 'paid')->sum('amount'),
            'pending_testimonies' => Testimony::where('status', 'pending')->count(),
            'by_country' => (clone $students)->selectRaw('country, count(*) as total')->groupBy('country')->orderByDesc('total')->limit(10)->get(),
        ];
    }
}
