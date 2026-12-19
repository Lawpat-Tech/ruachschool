<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\InvolvementRequest;
use App\Notifications\InvolvementUpdated;
use Illuminate\Http\Request;

/** Office view of Ruach Seraph / Ruach Volunteer applications and baptism requests. */
class InvolvementController extends Controller
{
    public function index(Request $r)
    {
        $q = InvolvementRequest::with('user:id,name,email,phone,matric_no,group_id,attendance_mode,country', 'user.group:id,name', 'handler:id,name')
            ->when($r->input('type'), fn ($q, $t) => $q->where('type', $t))
            ->when($r->input('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest();
        $counts = InvolvementRequest::selectRaw('type, status, count(*) as n')->groupBy('type', 'status')->get()
            ->groupBy('type')->map(fn ($g) => $g->pluck('n', 'status'));
        return ['data' => $q->limit(500)->get(), 'counts' => $counts];
    }

    public function update(Request $r, InvolvementRequest $involvement)
    {
        $data = $r->validate(['status' => 'required|in:pending,accepted,declined,completed', 'admin_note' => 'nullable|string|max:1000']);
        $changed = $involvement->status !== $data['status'];
        $involvement->update($data + ['handled_by' => $r->user()->id]);
        if ($changed && $data['status'] !== 'pending') $involvement->user->notify(new InvolvementUpdated($involvement));
        return $involvement->load('user:id,name,email', 'handler:id,name');
    }
}
