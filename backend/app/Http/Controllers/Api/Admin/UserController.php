<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class UserController extends Controller
{
    public function index(Request $r)
    {
        return User::with('roles:id,name', 'pastor:id,name', 'cohort:id,name', 'group:id,name')
            ->when($r->input('role'), fn ($q, $role) => $q->role($role))
            ->when($r->input('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($r->input('group_id'), fn ($q, $g) => $q->where('group_id', $g))
            ->when($r->input('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('email', 'like', "%$s%")->orWhere('matric_no', 'like', "%$s%")))
            ->orderBy('name')->paginate(30);
    }

    public function pastors()
    {
        return User::role('pastor')->withCount('students')->orderBy('name')->get(['id', 'name', 'email']);
    }

    /** Create a staff account (chancellor, admin, pastor). */
    public function store(Request $r)
    {
        $data = $r->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|unique:users,email',
            'phone' => 'nullable|string|max:30',
            'password' => 'required|string|min:8',
            'roles' => 'required|array|min:1',
            'roles.*' => ['string', Rule::exists('roles', 'name')],
        ]);
        $this->guardSuperAdmin($r, $data['roles']);
        abort_if(! $r->user()->hasRole('super_admin') && \App\Support\Feature::on('minister_must_be_student') && array_intersect($data['roles'], ['pastor', 'junior_minister']), 422,
            'Ruach ministers must have been students. Find the person under Students and use “Make Ruach minister” (the Super Admin can add them directly).');
        $user = User::create([
            'name' => $data['name'], 'email' => strtolower($data['email']), 'phone' => $data['phone'] ?? null,
            'password' => Hash::make($data['password']), 'status' => 'active',
        ]);
        $user->syncRoles($data['roles']);
        return response()->json($user->load('roles:id,name'), 201);
    }

    public function update(Request $r, User $user)
    {
        $data = $r->validate([
            'name' => 'sometimes|string|max:120',
            'phone' => 'nullable|string|max:30',
            'status' => 'sometimes|in:pending,active,suspended,fellow',
            'group_id' => 'nullable|exists:student_groups,id',
            'graduated_year' => 'nullable|integer|min:2000|max:2100',
            'level' => 'sometimes|integer|min:0|max:20',
            'camp_id' => 'nullable|exists:camps,id',
            'cohort_id' => 'nullable|exists:cohorts,id',
            'pastor_id' => ['nullable', Rule::exists('users', 'id')],
            'attendance_mode' => 'sometimes|in:onsite,online',
        ]);
        $groupChanged = array_key_exists('group_id', $data) && $data['group_id'] != $user->group_id;
        if (array_key_exists('group_id', $data) && $data['group_id']) {
            $data['pastor_id'] = \App\Models\StudentGroup::find($data['group_id'])->pastor_id;
        }
        if ($groupChanged) $data['accountability_group_id'] = null;
        if (($data['status'] ?? null) === 'fellow' && ! $user->isFellow()) {
            $data['graduated_year'] ??= now()->year;
        }
        $user->update($data);
        if ($groupChanged && $user->group_id) app(\App\Services\AccountabilityService::class)->place($user->fresh());
        if ($user->isFellow()) \App\Models\Community::where('slug', 'fellows')->first()?->members()->syncWithoutDetaching([$user->id]);
        return $user->fresh(['roles:id,name', 'pastor:id,name', 'group:id,name']);
    }

    /** Assign many students to a pastor at once. */
    public function assignPastor(Request $r)
    {
        $data = $r->validate(['pastor_id' => 'nullable|exists:users,id', 'student_ids' => 'required|array', 'student_ids.*' => 'integer']);
        if ($data['pastor_id']) abort_unless(User::find($data['pastor_id'])->hasRole('pastor'), 422, 'Selected user is not a pastor.');
        $n = User::role('student')->whereIn('id', $data['student_ids'])->update(['pastor_id' => $data['pastor_id']]);
        return ['updated' => $n];
    }

    /** Super Admin: set a user's roles and direct (extra) permissions. */
    public function access(Request $r, User $user)
    {
        $data = $r->validate([
            'roles' => 'array', 'roles.*' => ['string', Rule::exists('roles', 'name')],
            'permissions' => 'array', 'permissions.*' => ['string', Rule::exists('permissions', 'name')],
        ]);
        if (isset($data['roles'])) {
            $this->guardSuperAdmin($r, $data['roles']);
            abort_if($user->id === $r->user()->id && ! in_array('super_admin', $data['roles']), 422, 'You cannot remove your own Super Admin role.');
            $user->syncRoles($data['roles']);
        }
        if (isset($data['permissions'])) $user->syncPermissions($data['permissions']);
        return $user->load('roles:id,name', 'permissions:id,name');
    }

    /**
     * Make an existing student or Fellow a Ruach minister (group pastor, assistant or Ruach Junior minister).
     * Their student record, matric number and history are kept.
     */
    public function makeMinister(Request $r, User $user)
    {
        $data = $r->validate([
            'role' => ['required', Rule::in(['pastor', 'junior_minister'])],
            'group_id' => 'nullable|exists:student_groups,id',
            'as' => 'nullable|in:pastor,assistant',
            'keep_student' => 'boolean',
        ]);
        abort_if(\App\Support\Feature::on('minister_must_be_student') && ! $user->matric_no && ! $user->hasRole('student') && ! $user->isFellow(), 422,
            'Ruach ministers must have been students first.');
        $user->assignRole($data['role']);
        if (! ($data['keep_student'] ?? false) && $user->hasRole('student')) $user->removeRole('student');
        if (! empty($data['group_id'])) {
            $g = \App\Models\StudentGroup::find($data['group_id']);
            if (($data['as'] ?? 'assistant') === 'pastor') {
                $g->update(['pastor_id' => $user->id]);
                User::where('group_id', $g->id)->update(['pastor_id' => $user->id]);
            } else {
                $g->assistants()->syncWithoutDetaching([$user->id]);
            }
        }
        \App\Models\InvolvementRequest::where('user_id', $user->id)->where('type', 'minister')->where('status', 'pending')
            ->update(['status' => 'accepted', 'handled_by' => $r->user()->id]);
        return $user->load('roles:id,name');
    }

    public function roles()
    {
        return [
            'roles' => Role::with('permissions:id,name')->orderBy('id')->get(['id', 'name']),
            'permissions' => Permission::orderBy('name')->pluck('name'),
        ];
    }

    public function createRole(Request $r)
    {
        $data = $r->validate(['name' => 'required|string|max:40|alpha_dash|unique:roles,name']);
        return response()->json(Role::create(['name' => strtolower($data['name']), 'guard_name' => 'web']), 201);
    }

    public function syncRolePermissions(Request $r, Role $role)
    {
        abort_if($role->name === 'super_admin', 422, 'Super Admin always has every permission.');
        $data = $r->validate(['permissions' => 'array', 'permissions.*' => ['string', Rule::exists('permissions', 'name')]]);
        $role->syncPermissions($data['permissions'] ?? []);
        return $role->load('permissions:id,name');
    }

    private function guardSuperAdmin(Request $r, array $roles): void
    {
        abort_if(in_array('super_admin', $roles) && ! $r->user()->hasRole('super_admin'), 403, 'Only a Super Admin can grant Super Admin.');
    }
}
