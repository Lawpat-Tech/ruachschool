<?php
// Fills the LOCAL demo database with realistic activity for the explainer video. Never run against the live site.
$base = dirname(__DIR__, 3).'/backend';
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Models\{User, Cohort, DailyInsight, AttendanceMark, Camp, CampDate, CampMark, CampResponse, Quiz, QuizAttempt, Registration, StudentGroup};
use Carbon\Carbon;
mt_srand(7);

User::where('name', 'Yemi Alade')->update(['name' => 'Yemisi Adeyemi']);
$cohort = Cohort::find(1);
$cohort->update(['starts_on' => '2026-11-21', 'ends_on' => '2027-05-22']);
$students = User::role('student')->where('status', 'active')->whereNotNull('group_id')->get();
User::whereIn('id', $students->pluck('id'))->update(['created_at' => '2026-11-20 09:00:00', 'cohort_id' => 1]);
foreach ([4 => '08031110004', 5 => '08031110005', 6 => '08031110006', 17 => '08031110017', 18 => '08031110018', 23 => '08031110023'] as $id => $ph) User::where('id', $id)->update(['phone' => $ph]);

// Daily insights over the past four weeks (different faithfulness per student)
$lines = ['Today I understood that God does His work by His Spirit, not by my strength.', 'I learnt to wait on the Lord in prayer before I act.',
  'The devotional reminded me that obedience opens doors that effort cannot.', 'God showed me that my covenant time is where my strength is renewed.',
  'I saw that the Holy Spirit is a Person who desires fellowship with me every day.'];
$faith = [4 => .92, 5 => .97, 6 => .7, 17 => .85, 18 => .6, 19 => .3, 20 => .8, 21 => .75, 22 => .55, 23 => .9, 24 => .65, 25 => .8, 7 => .88, 8 => .7, 9 => .5, 26 => .6];
DailyInsight::query()->delete();
for ($d = Carbon::parse('2026-11-21'); $d->lt(today()); $d->addDay()) {
  foreach ($students as $s) {
    if (mt_rand() / mt_getrandmax() > ($faith[$s->id] ?? .6)) continue;
    $body = $lines[mt_rand(0, 4)].' '.$lines[mt_rand(0, 4)].' I will apply this today in my home, my work and my walk with God, trusting Him for strength.';
    DailyInsight::create(['user_id' => $s->id, 'date' => $d->toDateString(), 'body' => $body, 'source' => $s->id === 26 ? 'paper' : 'online', 'recorded_by' => $s->id === 26 ? 2 : null]);
  }
}

// Saturday register: Ibrahim missed the last four Saturdays in a row (absence alert)
foreach (AttendanceMark::where('user_id', 19)->get() as $m) $m->update(['status' => 'absent', 'arrived_at' => null]);
foreach (['2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19'] as $day) {
  AttendanceMark::updateOrCreate(['user_id' => 19, 'date' => $day], ['student_group_id' => 1, 'status' => 'absent']);
}

// Quiz scores
QuizAttempt::query()->delete();
$quiz = Quiz::where('audience', 'students')->first();
if ($quiz) foreach ($students as $s) {
  if ($s->id === 19) continue;
  $score = min(10, max(3, (int) round(($faith[$s->id] ?? .6) * 10) + mt_rand(-1, 1)));
  QuizAttempt::create(['quiz_id' => $quiz->id, 'user_id' => $s->id, 'answers' => [], 'score' => $score, 'total' => 10]);
}

// Alpha Camp held Thursday 17 – Saturday 19 Dec; Kratos Camp set for March
$alpha = Camp::where('slug', 'alpha')->first(); $kratos = Camp::where('slug', 'kratos')->first();
CampDate::updateOrCreate(['cohort_id' => 1, 'camp_id' => $alpha->id], ['starts_on' => '2026-12-17']);
CampDate::updateOrCreate(['cohort_id' => 1, 'camp_id' => $kratos->id], ['starts_on' => '2027-03-12']);
CampMark::query()->delete(); CampResponse::query()->delete();
foreach ($students as $s) {
  CampResponse::create(['camp_id' => $alpha->id, 'user_id' => $s->id, 'coming' => $s->id !== 9, 'reason' => $s->id === 9 ? 'I travelled to Abuja for my sister\'s wedding that weekend.' : null]);
  for ($d = 1; $d <= 3; $d++) foreach (['morning', 'evening'] as $sess) {
    $st = 'present'; $reason = null;
    if ($s->id === 9) { $st = 'absent'; $reason = 'I travelled to Abuja for my sister\'s wedding that weekend.'; }
    elseif ($s->id === 19) $st = 'absent';
    elseif ($s->id === 4 && $d === 2 && $sess === 'morning') $st = 'late';
    elseif ($s->id === 18 && $d === 3 && $sess === 'evening') { $st = 'absent'; $reason = 'My son was ill and I had to take him to the clinic.'; }
    elseif ($s->id === 22 && $d === 1 && $sess === 'morning') $st = 'late';
    CampMark::create(['camp_id' => $alpha->id, 'user_id' => $s->id, 'day' => $d, 'session' => $sess, 'status' => $st, 'reason' => $reason,
      'reason_at' => $reason ? now() : null, 'reminded_at' => $st !== 'present' ? now()->subDay() : null, 'reminders' => $st !== 'present' ? 1 : 0, 'marked_by' => 2]);
  }
}

// Referrals: a few completed, Chinedu sponsored one; Blessing Etuk (pending) asked Chinedu to pay
$ref = fn ($u, $by, $sponsor = null) => Registration::updateOrCreate(['email' => User::find($u)->email ?? "u$u@demo.ruachschool.test"], [
  'reference' => 'RUACH-DEMO-'.$u, 'first_name' => explode(' ', User::find($u)->name)[0], 'last_name' => explode(' ', User::find($u)->name, 2)[1] ?? '',
  'phone' => User::find($u)->phone ?? '08000000000', 'country' => 'Nigeria', 'attendance_mode' => 'onsite', 'payment_method' => 'transfer',
  'amount' => 1000000, 'currency' => 'NGN', 'status' => 'paid', 'paid_at' => now()->subDays(30), 'user_id' => $u, 'cohort_id' => 1,
  'referred_by_id' => $by, 'sponsor_id' => $sponsor, 'programme' => 'adult']);
$pairs = [[23, 5], [21, 5], [20, 5], [24, 4, 4], [22, 4], [25, 2], [17, 2], [8, 7], [6, 5]];
foreach ($pairs as $p) { $ref($p[0], $p[1], $p[2] ?? null); User::where('id', $p[0])->update(['referred_by_id' => $p[1]]); }

// Chinedu's demo: today's insight not yet written; a lateness without a reason
DailyInsight::where('user_id', 4)->where('date', today()->toDateString())->delete();
AttendanceMark::where('user_id', 4)->update(['reason' => null, 'reason_at' => null]);
echo "demo data ready\n";
