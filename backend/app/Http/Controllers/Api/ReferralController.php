<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Registration;
use App\Models\Setting;
use App\Models\User;
use App\Services\PaystackService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Referral links. Everyone (students, Fellows, Ruach pastors and ministers) has a link; whoever registers through it
 * is counted for them. A referrer can pay the registration of someone they referred who cannot pay.
 * A referral counts once the registration is paid; pending ones are shown separately.
 */
class ReferralController extends Controller
{
    /** [referrer_id => ['referred' => n, 'confirmed' => n, 'sponsored' => n]] from adult registrations. */
    private function tallies(?array $onlyReferrers = null): Collection
    {
        return Registration::whereNotNull('referred_by_id')->where('programme', '!=', 'junior')
            ->when($onlyReferrers !== null, fn ($q) => $q->whereIn('referred_by_id', $onlyReferrers))
            ->get(['referred_by_id', 'status', 'sponsor_id', 'email'])
            ->groupBy('referred_by_id')
            ->map(fn ($g, $id) => [
                'referred' => $g->unique('email')->count(),
                'confirmed' => $g->where('status', 'paid')->unique('email')->count(),
                'sponsored' => $g->where('status', 'paid')->where('sponsor_id', (int) $id)->count(),
            ]);
    }

    /** Ranked list of referrers: most confirmed referrals first, ties share a rank. */
    private function leaderboard(int $limit = 0): Collection
    {
        $t = $this->tallies();
        $users = User::with('group:id,name', 'roles:id,name')->whereIn('id', $t->keys())->get(['id', 'name', 'matric_no', 'group_id', 'avatar_path', 'updated_at'])->keyBy('id');
        $rows = $t->map(fn ($c, $id) => ['user_id' => (int) $id, 'name' => $users[$id]->name ?? 'Former member', 'matric_no' => $users[$id]->matric_no ?? null,
            'group' => $users[$id]?->group?->name, 'role' => $this->roleLabel($users[$id] ?? null), 'avatar_url' => $users[$id]?->avatarUrl()] + $c)
            ->sortBy([['confirmed', 'desc'], ['referred', 'desc'], ['name', 'asc']])->values();
        $rank = 0; $prev = null;
        $rows = $rows->map(function ($r, $i) use (&$rank, &$prev) {
            if ($prev === null || $prev !== [$r['confirmed'], $r['referred']]) $rank = $i + 1;
            $prev = [$r['confirmed'], $r['referred']];
            return $r + ['rank' => $r['confirmed'] > 0 ? $rank : null]; // ranked once someone has completed registration
        });
        return $limit ? $rows->take($limit)->values() : $rows;
    }

    private function roleLabel(?User $u): string
    {
        if (! $u) return '';
        $roles = $u->roles->pluck('name');
        return match (true) {
            $roles->contains('pastor') => 'Ruach pastor', $roles->contains('junior_minister') => 'Junior minister',
            $roles->contains('student') && $u->status === 'fellow' => 'Fellow', $roles->contains('student') => 'Student',
            default => 'Office',
        };
    }

    private function item(Registration $g, ?int $me = null): array
    {
        return ['id' => $g->id, 'name' => $g->full_name, 'phone' => $g->phone, 'email' => $g->email, 'status' => $g->status,
            'registered_at' => $g->created_at?->toDateString(), 'paid_at' => $g->paid_at?->toDateString(),
            'sponsor_requested' => (bool) $g->sponsor_requested, 'sponsor' => $g->sponsor?->name, 'sponsored_by_me' => $me && $g->sponsor_id === $me,
            'amount' => $g->amount, 'currency' => $g->currency, 'payment_method' => $g->payment_method, 'referrer' => $g->referrer?->name,
            'matric_no' => $g->user?->matric_no, 'group' => $g->user?->group?->name];
    }

    /** My link, my count and rank, the people I referred, and the top referrers. */
    public function mine(Request $r)
    {
        $u = $r->user();
        $regs = Registration::with('sponsor:id,name', 'user:id,matric_no,group_id', 'user.group:id,name')->where('referred_by_id', $u->id)
            ->where('programme', '!=', 'junior')->latest()->get()->unique('email')->values();
        $board = $this->leaderboard();
        $me = $board->firstWhere('user_id', $u->id);
        return [
            'code' => $u->referralCode(), 'path' => '/register?ref='.$u->referralCode(),
            'referred' => $regs->count(), 'confirmed' => $regs->where('status', 'paid')->count(),
            'sponsored' => $regs->where('status', 'paid')->where('sponsor_id', $u->id)->count(),
            'rank' => $me['rank'] ?? null, 'referrers' => $board->count(),
            'fee' => (int) Setting::get('registration_fee'), 'currency' => Setting::get('currency'),
            'items' => $regs->map(fn ($g) => $this->item($g, $u->id)),
            'leaderboard' => $board->take(10)->values(),
        ];
    }

    /** Pay the registration of someone I referred. Returns what the Paystack popup or bank transfer needs. */
    public function pay(Request $r, Registration $registration, PaystackService $paystack)
    {
        $u = $r->user();
        abort_unless($registration->referred_by_id === $u->id, 403, 'You can only pay for people you referred.');
        abort_if($registration->status === 'paid', 422, 'This registration is already paid.');
        $data = $r->validate(['method' => 'required|in:paystack,transfer']);
        $registration->update(['sponsor_id' => $u->id, 'payment_method' => $data['method'],
            'status' => $registration->status === 'awaiting_confirmation' && $data['method'] === 'transfer' ? 'awaiting_confirmation' : 'pending']);
        return ['reference' => $registration->reference, 'amount' => $registration->amount, 'currency' => $registration->currency,
            'email' => $u->email ?: $registration->email, 'name' => $registration->full_name, 'paystack_public_key' => $paystack->publicKey(),
            'bank' => ['bank_name' => Setting::get('bank_name'), 'account_name' => Setting::get('bank_account_name'), 'account_number' => Setting::get('bank_account_number')]];
    }

    /** Pastor: students in my groups who were referred, and the top referrers. */
    public function pastor(Request $r)
    {
        $ids = $r->user()->can('students.view_all') ? null : $r->user()->overseenGroupIds();
        $students = User::role('student')->whereNotNull('referred_by_id')
            ->when($ids !== null, fn ($q) => $q->whereIn('group_id', $ids))
            ->with('referrer:id,name', 'group:id,name')->orderBy('name')->get(['id', 'name', 'matric_no', 'group_id', 'referred_by_id', 'created_at']);
        $sponsors = Registration::whereIn('user_id', $students->pluck('id'))->where('status', 'paid')->whereNotNull('sponsor_id')->with('sponsor:id,name')->get()->keyBy('user_id');
        return [
            'students' => $students->map(fn ($s) => ['id' => $s->id, 'name' => $s->name, 'matric_no' => $s->matric_no, 'group' => $s->group?->name,
                'referrer' => $s->referrer?->name, 'referrer_id' => $s->referred_by_id, 'sponsor' => $sponsors[$s->id]?->sponsor?->name, 'joined' => $s->created_at?->toDateString()]),
            'leaderboard' => $this->leaderboard(10),
        ];
    }

    /** Office: every referrer ranked, and every referred registration. */
    public function office(Request $r)
    {
        $regs = Registration::with('referrer:id,name', 'sponsor:id,name', 'user:id,matric_no,group_id', 'user.group:id,name')
            ->whereNotNull('referred_by_id')->where('programme', '!=', 'junior')
            ->when($r->input('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest()->limit(1000)->get();
        $board = $this->leaderboard();
        $all = Registration::whereNotNull('referred_by_id')->where('programme', '!=', 'junior');
        $data = [
            'totals' => ['referred' => (clone $all)->distinct('email')->count('email'), 'confirmed' => (clone $all)->where('status', 'paid')->distinct('email')->count('email'),
                'sponsored' => (clone $all)->where('status', 'paid')->whereColumn('sponsor_id', 'referred_by_id')->count(), 'referrers' => $board->count()],
            'leaderboard' => $board,
            'items' => $regs->map(fn ($g) => $this->item($g)),
        ];
        if ($r->input('format') === 'csv') {
            $out = fopen('php://temp', 'r+');
            fputcsv($out, ['Rank', 'Referrer', 'Role', 'Group', 'Referred', 'Confirmed (paid)', 'Paid for by referrer']);
            foreach ($board as $b) fputcsv($out, [$b['rank'], $b['name'], $b['role'], $b['group'], $b['referred'], $b['confirmed'], $b['sponsored']]);
            rewind($out);
            return response(stream_get_contents($out), 200, ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => 'attachment; filename="ruach-referrals.csv"']);
        }
        return $data;
    }
}
