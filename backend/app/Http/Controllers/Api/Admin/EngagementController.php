<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Pastor\ManageController;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\EngagementService;
use App\Services\StudentService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Office: add students by hand, and the engagement / certification list for an intake. */
class EngagementController extends Controller
{
    public function __construct(private EngagementService $engagement, private StudentService $students) {}

    public function storeStudent(Request $r)
    {
        $data = $r->validate(ManageController::enrolRules() + ['cohort_id' => 'nullable|exists:cohorts,id']);
        if (empty($data['email']) && empty($data['managed_by_pastor'])) {
            throw ValidationException::withMessages(['email' => 'Add an email address so the student can sign in, or tick that their group pastor manages their portal.']);
        }
        return response()->json($this->students->enrol($data, $r->user()), 201);
    }

    /** Ranked engagement for an intake (and optionally a group). ?format=csv downloads the certification list. */
    public function index(Request $r)
    {
        $cohortId = $r->integer('cohort_id') ?: \App\Models\Cohort::current()?->id;
        $users = User::role('student')->whereNull('withdrawn_at')->whereIn('status', ['active', 'fellow'])->with('group:id,name', 'cohort')
            ->when($cohortId, fn ($q) => $q->where('cohort_id', $cohortId))
            ->when($r->integer('group_id'), fn ($q, $g) => $q->where('group_id', $g))
            ->get();
        $rows = $this->engagement->ranked($users);

        if ($r->input('format') === 'csv') {
            $labels = EngagementService::LABELS;
            return response()->streamDownload(function () use ($rows, $labels) {
                $out = fopen('php://output', 'w');
                fputcsv($out, array_merge(['Rank', 'Name', 'Matric no', 'Group', 'Engagement %', 'Qualifies'], array_map(fn ($l) => "$l %", array_values($labels))));
                foreach ($rows as $row) {
                    fputcsv($out, array_merge([$row['rank'], $row['name'], $row['matric_no'], $row['group'], $row['score'], $row['qualifies'] ? 'Yes' : 'No'],
                        array_map(fn ($k) => $row['components'][$k]['rate'], array_keys($labels))));
                }
                fclose($out);
            }, 'ruach-certification-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
        }

        return ['cohort_id' => $cohortId, 'threshold' => $this->engagement->threshold(), 'weights' => $this->engagement->weights(),
            'labels' => EngagementService::LABELS, 'students' => $rows,
            'qualified' => $rows->where('qualifies', true)->count()];
    }
}
