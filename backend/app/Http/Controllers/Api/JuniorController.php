<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JuniorStudent;
use App\Models\User;
use Illuminate\Http\Request;

/** Ruach Junior roll, for Ruach Junior ministers and the office. */
class JuniorController extends Controller
{
    public function index(Request $r)
    {
        $me = $r->user();
        return JuniorStudent::with('minister:id,name', 'cohort:id,name')
            ->when($r->input('age_group'), fn ($q, $a) => $q->where('age_group', $a))
            ->when($r->boolean('mine'), fn ($q) => $q->where('minister_id', $me->id))
            ->when($r->input('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('first_name', 'like', "%$s%")->orWhere('last_name', 'like', "%$s%")
                ->orWhere('guardian_name', 'like', "%$s%")->orWhere('matric_no', 'like', "%$s%")))
            ->orderBy('age_group')->orderBy('first_name')->paginate(50);
    }

    public function summary()
    {
        return [
            'by_age_group' => JuniorStudent::selectRaw('age_group, count(*) as n')->groupBy('age_group')->pluck('n', 'age_group'),
            'total' => JuniorStudent::count(),
            'ministers' => User::role('junior_minister')->withCount(['juniorStudents'])->orderBy('name')->get(['id', 'name', 'email', 'phone']),
        ];
    }

    public function update(Request $r, JuniorStudent $junior)
    {
        $data = $r->validate([
            'minister_id' => 'nullable|exists:users,id', 'status' => 'sometimes|in:active,inactive,graduated',
            'age_group' => 'sometimes|in:'.implode(',', JuniorStudent::AGE_GROUPS), 'medical_notes' => 'nullable|string|max:1000',
        ]);
        if ($data['minister_id'] ?? null) abort_unless(User::find($data['minister_id'])->hasRole('junior_minister'), 422, 'Choose a Ruach Junior minister.');
        $junior->update($data);
        return $junior->load('minister:id,name');
    }
}
