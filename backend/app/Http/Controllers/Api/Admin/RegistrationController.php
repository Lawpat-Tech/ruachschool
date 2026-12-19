<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Registration;
use App\Services\RegistrationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class RegistrationController extends Controller
{
    public function index(Request $r)
    {
        return Registration::with('cohort:id,name', 'referrer:id,name', 'sponsor:id,name')
            ->when($r->input('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($r->input('mode'), fn ($q, $m) => $q->where('attendance_mode', $m))
            ->when($r->input('programme'), fn ($q, $p) => $q->where('programme', $p))
            ->when($r->input('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('email', 'like', "%$s%")
                ->orWhere('first_name', 'like', "%$s%")->orWhere('last_name', 'like', "%$s%")->orWhere('reference', 'like', "%$s%")))
            ->latest()->paginate(30)
            ->through(fn ($x) => $x->toArray() + ['has_proof' => (bool) $x->proof_path]);
    }

    public function proof(Registration $registration)
    {
        abort_unless($registration->proof_path, 404);
        return Storage::disk('local')->download($registration->proof_path);
    }

    public function confirm(Request $r, Registration $registration, RegistrationService $service)
    {
        return ['status' => 'paid'] + $service->markPaid($registration, null, $r->user()->id);
    }

    public function reject(Request $r, Registration $registration)
    {
        abort_if($registration->status === 'paid', 422, 'A paid registration cannot be rejected.');
        $registration->update(['status' => 'rejected', 'admin_note' => $r->input('note')]);
        return $registration;
    }
}
