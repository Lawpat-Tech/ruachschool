<?php

namespace Database\Seeders;

use App\Models\Camp;
use App\Models\ClassSession;
use App\Models\Cohort;
use App\Models\Community;
use App\Models\CommunityPost;
use App\Models\Devotional;
use App\Models\PostLike;
use App\Models\StudentGroup;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Demo accounts and sample content for trying the platform locally.
 * Runs automatically only when APP_ENV=local (or SEED_DEMO=true). Never enable in production.
 *
 *   Super Admin  superadmin@ruachschool.test  ChangeMe!2026   (from DatabaseSeeder / .env)
 *   Pastor       pastor@ruachschool.test      Pastor!2026
 *   Student      student@ruachschool.test     Student!2026
 *   Fellow       fellow@ruachschool.test      Fellow!2026
 *   Assistant    assistant@ruachschool.test   Pastor!2026    (assistant in Group 1)
 *   Junior min.  junior@ruachschool.test      Junior!2026    (Ruach Junior minister)
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $cohort = Cohort::where('is_active', true)->latest('starts_on')->first();
        $alpha = Camp::where('slug', 'alpha')->first();

        $mk = function (string $email, string $name, string $password, string $role, array $extra = []) {
            $u = User::firstOrCreate(['email' => $email], $extra + ['name' => $name, 'password' => Hash::make($password), 'status' => 'active']);
            $u->syncRoles([$role]);
            return $u;
        };

        // Ruach ministers (pastors)
        $pastor = $mk('pastor@ruachschool.test', 'Pastor Emeka Obi', 'Pastor!2026', 'pastor', ['phone' => '+2348030000001', 'country' => 'Nigeria']);
        $pastor2 = $mk('pastor2@ruachschool.test', 'Pastor Funke Adeyemi', 'Pastor!2026', 'pastor', ['phone' => '+2348030000002', 'country' => 'Nigeria']);

        $assistant = $mk('assistant@ruachschool.test', 'Minister Kelechi Nnaji', 'Pastor!2026', 'pastor', ['phone' => '+2348030000003', 'country' => 'Nigeria']);
        $assistant2 = $mk('assistant2@ruachschool.test', 'Minister Halima Yusuf', 'Pastor!2026', 'pastor', ['phone' => '+2348030000004', 'country' => 'Nigeria']);
        $juniorMinister = $mk('junior@ruachschool.test', 'Minister Esther Danjuma', 'Junior!2026', 'junior_minister', ['phone' => '+2348030000005', 'country' => 'Nigeria']);

        // Numbered groups, each with a group pastor and two assistants
        StudentGroup::where('name', 'Group A — Shekinah')->update(['name' => 'Group 1', 'number' => 1]);
        StudentGroup::where('name', 'Group B — Zion')->update(['name' => 'Group 2', 'number' => 2]);
        $g1 = StudentGroup::firstOrCreate(['cohort_id' => $cohort?->id, 'number' => 1], ['name' => 'Group 1', 'pastor_id' => $pastor->id, 'capacity' => 100]);
        $g2 = StudentGroup::firstOrCreate(['cohort_id' => $cohort?->id, 'number' => 2], ['name' => 'Group 2', 'pastor_id' => $pastor2->id, 'capacity' => 100]);
        $g1->update(['description' => null]); $g2->update(['description' => null]);
        $g1->assistants()->syncWithoutDetaching([$assistant->id, $assistant2->id]);

        $studentDefaults = fn ($g, $country, $mode) => [
            'country' => $country, 'attendance_mode' => $mode, 'cohort_id' => $cohort?->id, 'camp_id' => $alpha?->id,
            'level' => 1, 'group_id' => $g->id, 'pastor_id' => $g->pastor_id,
        ];

        $student = $mk('student@ruachschool.test', 'Chinedu Okafor', 'Student!2026', 'student', $studentDefaults($g1, 'Nigeria', 'online') + ['city' => 'Enugu']);
        foreach ([
            ['adaeze@demo.ruachschool.test', 'Adaeze Nwosu', $g1, 'Nigeria', 'onsite'],
            ['kwame@demo.ruachschool.test', 'Kwame Mensah', $g1, 'Ghana', 'online'],
            ['blessing@demo.ruachschool.test', 'Blessing Eze', $g2, 'United Kingdom', 'online'],
            ['tolu@demo.ruachschool.test', 'Tolulope Bello', $g2, 'Nigeria', 'onsite'],
            ['samuel@demo.ruachschool.test', 'Samuel Johnson', $g2, 'United States', 'online'],
        ] as [$e, $n, $g, $c, $m]) {
            $mk($e, $n, 'Student!2026', 'student', $studentDefaults($g, $c, $m));
        }
        // More Group 1 students, so the group divides into several accountability groups of 5
        foreach ([
            ['Emeka Nwankwo', 'Engineer', 'Christ Embassy'], ['Funmilayo Ojo', 'Nurse', 'RCCG'], ['Ibrahim Musa', 'Accountant', 'ECWA'],
            ['Ngozi Eze', 'Teacher', 'Dunamis'], ['Yemi Alade', 'Fashion designer', 'House on the Rock'], ['Uche Obi', 'Banker', 'Living Faith Church'],
            ['Amaka Igwe', 'Medical doctor', 'Catholic (Charismatic Renewal)'], ['Segun Bakare', 'Software developer', 'Daystar'], ['Zainab Bello', 'Lawyer', 'MFM'],
        ] as $i => [$n, $occ, $church]) {
            $e = strtolower(str_replace(' ', '.', $n)).'@demo.ruachschool.test';
            $mk($e, $n, 'Student!2026', 'student', $studentDefaults($g1, 'Nigeria', $i % 2 ? 'online' : 'onsite') + ['occupation' => $occ, 'church' => $church, 'city' => 'Lagos']);
        }
        $student->update(['occupation' => $student->occupation ?? 'Civil servant', 'church' => $student->church ?? 'Ruach worship centre']);
        foreach ([['adaeze@demo.ruachschool.test', 'Pharmacist', 'Deeper Life'], ['kwame@demo.ruachschool.test', 'Architect', 'Church of Pentecost']] as [$e, $o, $c]) {
            User::where('email', $e)->whereNull('occupation')->update(['occupation' => $o, 'church' => $c, 'bio' => "Loving God and serving in Group 1."]);
        }

        foreach (User::role('student')->whereNull('matric_no')->get() as $s) $s->update(['matric_no' => sprintf('RS/%s/%05d', now()->format('y'), $s->id)]);

        // Fellows (graduates)
        $fellowsCommunity = Community::where('slug', 'fellows')->first();
        $fellow = $mk('fellow@ruachschool.test', 'Ngozi Umeh', 'Fellow!2026', 'student', [
            'status' => 'fellow', 'graduated_year' => 2025, 'first_attended_year' => 2025, 'country' => 'Nigeria', 'city' => 'Lagos',
            'bio' => 'Ruach Fellow, class of 2025. Intercessor and youth worker in Lagos.',
        ]);
        $others = [];
        foreach ([
            ['ifeoma@demo.ruachschool.test', 'Ifeoma Chukwu', 2024, 'Abuja', 'Nigeria', 'Walking in the Spirit daily. Choir lead.'],
            ['david@demo.ruachschool.test', 'David Okonkwo', 2025, 'Houston', 'United States', 'Fellow 2025. Business owner and men\'s fellowship leader.'],
            ['grace@demo.ruachschool.test', 'Grace Akinyi', 2024, 'Nairobi', 'Kenya', 'Teacher. Ruach changed how I pray.'],
        ] as [$e, $n, $y, $city, $c, $bio]) {
            $others[] = $mk($e, $n, 'Fellow!2026', 'student', ['status' => 'fellow', 'graduated_year' => $y, 'city' => $city, 'country' => $c, 'bio' => $bio]);
        }
        $fellowsCommunity?->members()->syncWithoutDetaching(collect([$fellow, $pastor, $pastor2, ...$others])->pluck('id')->all());
        if ($cohort) Community::where('cohort_id', $cohort->id)->first()?->members()->syncWithoutDetaching(User::role('student')->where('cohort_id', $cohort->id)->pluck('id')->all());

        // Sample Fellows posts (clearly demo content)
        if ($fellowsCommunity && ! $fellowsCommunity->posts()->exists()) {
            $posts = [
                [$pastor, 'meet', "Welcome to Ruach Fellows! 🔥 This is your home after graduation. Introduce yourself: your name, your city and the year you finished Ruach."],
                [$fellow, 'testimony', "During Alpha Camp the Lord met me in a way I cannot explain. The fear that held me for years is gone. Two years on, I'm still walking in that freedom. To God be the glory!"],
                [$others[0], 'walk', "Walking with God is not one big moment; it's daily covenant time. What helped me most was keeping my devotional journal even after we graduated."],
                [$others[1], 'encouragement', "To every Fellow going through a dry season: the fire on the altar shall not go out (Lev 6:13). Keep showing up. He is faithful."],
                [$others[2], 'meet', "Greetings from Nairobi! Class of 2024. Any Fellows in East Africa? Let's connect and pray together."],
            ];
            foreach ($posts as $i => [$u, $cat, $body]) {
                $p = $fellowsCommunity->posts()->create(['user_id' => $u->id, 'category' => $cat, 'body' => $body, 'is_pinned' => $i === 0]);
                $p->created_at = now()->subHours(30 - $i * 6); $p->save();
            }
            $all = $fellowsCommunity->posts()->get();
            foreach ($all as $p) {
                foreach (collect([$fellow, $pastor, ...$others])->random(3) as $liker) {
                    if (PostLike::firstOrCreate(['community_post_id' => $p->id, 'user_id' => $liker->id])->wasRecentlyCreated) $p->increment('likes_count');
                }
            }
            $t = $all->firstWhere('category', 'testimony');
            foreach ([[$others[0], 'Glory to God! I remember that Saturday.'], [$pastor, 'Amen. Thank you for sharing, Ngozi. This will encourage many.']] as [$u, $b]) {
                $t->comments()->create(['user_id' => $u->id, 'body' => $b]); $t->increment('comments_count');
            }
        }

        // Accountability groups of 5 in each demo group; the demo student's group is led by Adaeze (10 days in)
        $acc = app(\App\Services\AccountabilityService::class);
        if (! \App\Models\AccountabilityGroup::where('student_group_id', $g1->id)->exists()) {
            $chinedu = $student->fresh();
            $adaezeU = User::where('email', 'adaeze@demo.ruachschool.test')->first();
            $first = \App\Models\AccountabilityGroup::create(['student_group_id' => $g1->id, 'number' => 1]);
            $chinedu->update(['accountability_group_id' => $first->id]);
            $adaezeU?->update(['accountability_group_id' => $first->id]);
            if ($adaezeU) {
                $acc->setLeader($first, $adaezeU->fresh(), notify: false);
                $first->update(['leader_since' => today()->subDays(10)]);
                \App\Models\AccountabilityLeader::where('accountability_group_id', $first->id)->update(['started_on' => today()->subDays(10)]);
            }
            $acc->form($g1);
            $acc->form($g2);
        }

        // Ruach Junior: a child of the demo student
        if (! \App\Models\JuniorStudent::where('guardian_email', $student->email)->exists()) {
            foreach ([['Chiamaka', '2014-05-12', 'female', 'JSS 2'], ['Obinna', '2010-09-03', 'male', 'SS 3']] as [$fn, $dob, $gen, $cls]) {
                $j = \App\Models\JuniorStudent::create([
                    'cohort_id' => $cohort?->id, 'guardian_user_id' => $student->id, 'minister_id' => $juniorMinister->id,
                    'first_name' => $fn, 'last_name' => 'Okafor', 'date_of_birth' => $dob, 'gender' => $gen, 'school_class' => $cls,
                    'age_group' => \App\Models\JuniorStudent::ageGroupFor($dob), 'guardian_name' => $student->name,
                    'guardian_email' => $student->email, 'guardian_phone' => '+2348030000010', 'guardian_relationship' => 'Father', 'attendance_mode' => 'onsite',
                ]);
                $j->update(['matric_no' => sprintf('RJ/%s/%05d', now()->format('y'), $j->id)]);
            }
        }

        // Seraph / Volunteer / baptism requests from other demo students
        $byEmail = fn ($e) => User::where('email', $e)->first();
        foreach ([
            ['adaeze@demo.ruachschool.test', 'seraph', ['area' => 'singing', 'voice_part' => 'Alto', 'experience' => 'Choir member for 4 years.']],
            ['kwame@demo.ruachschool.test', 'seraph', ['area' => 'instrument', 'instruments' => 'Keyboard, bass guitar', 'experience' => 'Church keyboardist.']],
            ['tolu@demo.ruachschool.test', 'volunteer', ['areas' => ['Ushering', 'Protocol'], 'availability' => 'Every Saturday from 6:00 AM']],
            ['blessing@demo.ruachschool.test', 'baptism', ['previously_baptized' => 'never', 'note' => 'I gave my life to Christ last year.']],
        ] as [$e, $type, $details]) {
            if ($u = $byEmail($e)) \App\Models\InvolvementRequest::firstOrCreate(['user_id' => $u->id, 'type' => $type], ['details' => $details]);
        }

        // Intake community: a post that mentions the demo student, so they have a notification to see
        $intake = $cohort ? Community::where('cohort_id', $cohort->id)->first() : null;
        $adaeze = $byEmail('adaeze@demo.ruachschool.test');
        if ($intake && $adaeze && ! $intake->posts()->exists()) {
            $post = $intake->posts()->create(['user_id' => $adaeze->id, 'category' => 'encouragement', 'mentions' => [['id' => $student->id, 'name' => $student->name]],
                'body' => "Group 1, let's keep praying for one another this week! @{$student->name} thank you for leading prayers on Saturday. 🙏"]);
            $notifier = app(\App\Services\CommunityNotifier::class);
            $notifier->mentioned([['id' => $student->id, 'name' => $student->name]], $adaeze, $post);
            $mine = $intake->posts()->create(['user_id' => $student->id, 'category' => 'testimony', 'body' => 'God healed my back pain during Saturday prayers. Thank You, Jesus!']);
            PostLike::firstOrCreate(['community_post_id' => $mine->id, 'user_id' => $adaeze->id]); $mine->increment('likes_count');
            $notifier->liked($student, $adaeze, $mine);
        }

        // A class today (so the live-class flow can be tried) and one recent class
        ClassSession::firstOrCreate(['title' => 'Demo: The Person of the Holy Spirit', 'held_on' => today()],
            ['cohort_id' => $cohort?->id, 'camp_id' => $alpha?->id, 'live_url' => 'https://meet.google.com/demo-ruach-class', 'description' => 'Demo class for testing the live-class flow.']);
        ClassSession::firstOrCreate(['title' => 'Demo: Altar of Covenant Time', 'held_on' => today()->subWeek()],
            ['cohort_id' => $cohort?->id, 'camp_id' => $alpha?->id, 'description' => 'Demo past class.']);

        // Today's devotional
        Devotional::firstOrCreate(['date' => today()], [
            'title' => 'Demo: Not by Might', 'scripture' => 'Zechariah 4:6',
            'body' => "This is a demo devotional so you can try the daily covenant time flow.\n\nThe work God has called you to will not be accomplished by human strength or ability, but by His Spirit. Today, yield your plans to Him.",
            'prayer' => 'Holy Spirit, I yield to You. Have Your way in me today.',
            'confession' => 'I am led by the Spirit of God. I walk in His power, not my own.',
        ]);
    
        // Birthdays: a few Group 1 members celebrate soon (day and month are what show)
        $dobs = ['student@ruachschool.test' => 9, 'adaeze@demo.ruachschool.test' => 2, 'kwame@demo.ruachschool.test' => 5];
        foreach ($dobs as $email => $inDays) {
            User::where('email', $email)->whereNull('date_of_birth')->update(['date_of_birth' => today()->addDays($inDays)->subYears(30 + $inDays)->toDateString()]);
        }
        User::where('group_id', $g1->id)->whereNull('date_of_birth')->orderBy('id')->get()->each(fn ($u, $i) => $u->update(['date_of_birth' => today()->addDays(12 + $i * 6)->subYears(28 + $i)->toDateString()]));
        $student->update(['whatsapp' => $student->whatsapp ?: '+2348030000101']);

        // Messages in the demo student's inbox: a prayer intention from the group pastor and the office's camp feedback form
        $svc = app(\App\Services\MessageService::class);
        if (! \App\Models\Message::exists()) {
            $svc->send(\App\Models\Message::create(['sender_id' => $pastor->id, 'kind' => 'prayer', 'audience' => 'group', 'audience_id' => $g1->id,
                'title' => 'Alpha Camp prayers — Day 1', 'prayer_date' => today(), 'camp_id' => $alpha?->id, 'channels' => ['inapp', 'email'],
                'body' => "Group 1, let us pray together today:\n\n1. For open heavens over Alpha Camp.\n2. For every student to encounter Christ personally.\n3. For our ministers and Fr. Patrick-Grace Henry.\n\nScripture: Acts 2:1–4"]));
            $svc->send(\App\Models\Message::create(['sender_id' => User::role('super_admin')->value('id'), 'kind' => 'form', 'audience' => 'all',
                'title' => 'Alpha Camp feedback form', 'link_url' => 'https://forms.gle/your-alpha-camp-feedback-form', 'channels' => ['inapp', 'email'],
                'body' => 'Thank you for attending Alpha Camp. Please take five minutes to tell us about your experience.']));
        }

        // Quizzes: one for every student, and one for Group 1's accountability groups
        if (! \App\Models\Quiz::exists()) {
            $qs = [
                ['What does "Ruach" mean?', ['Fire', 'Breath, wind or Spirit', 'Light'], 1],
                ['Which camp holds in month 3?', ['Kratos Camp', 'Alpha Camp', 'Camp 3'], 1],
                ['Complete the scripture: "Not by might, nor by power, but by…"', ['my Spirit', 'your strength', 'wisdom'], 0],
            ];
            foreach ([['Week 4 quiz: The Person of the Holy Spirit', 'students', null], ['Accountability quiz: Walking in the Spirit', 'accountability', $g1->id]] as [$title, $aud, $gid]) {
                $quiz = \App\Models\Quiz::create(['title' => $title, 'audience' => $aud, 'student_group_id' => $gid, 'is_published' => true,
                    'created_by' => $aud === 'students' ? User::role('super_admin')->value('id') : $pastor->id, 'closes_at' => now()->addWeeks(2),
                    'description' => $aud === 'accountability' ? 'Answer together as an accountability group. One member submits for the group.' : 'Three short questions from this week\'s class.']);
                foreach ($qs as $i => [$q, $o, $a]) $quiz->questions()->create(['question' => $q, 'options' => $o, 'answer' => $a, 'position' => $i]);
            }
        }
    
        // Attendance register for the last three Saturdays, collectibles, giving and a week of Covenant time polls
        if (! \App\Models\AttendanceMark::exists()) {
            $members = User::where('group_id', $g1->id)->role('student')->orderBy('id')->get();
            $att = app(\App\Services\AttendanceService::class);
            foreach ([3, 2, 1] as $w) {
                $sat = today()->previous(\Carbon\Carbon::SATURDAY)->subWeeks($w - 1)->toDateString();
                foreach ($members as $i => $m) {
                    $k = ($i + $w) % 7;
                    [$st, $time] = match (true) { $k === 0 => ['absent', null], $k === 1 => ['late', '07:2'.$w], $k === 2 && $w === 2 => ['excused', null], default => ['present', '06:'.(10 + $i)] };
                    $att->mark($m, $sat, $st, $time, $st === 'excused' ? 'Travelled for work' : null, $pastor);
                }
            }
            foreach ($members as $i => $m) {
                foreach (['id_card' => $i < 9, 'file' => $i < 11, 'jotter' => $i < 6] as $item => $yes) {
                    if ($yes) \App\Models\Collectible::firstOrCreate(['user_id' => $m->id, 'item' => $item], ['collected_at' => now()->subDays(20 - $i), 'given_by' => $pastor->id]);
                }
            }
            foreach ($members->take(7) as $i => $m) {
                \App\Models\Gift::create(['user_id' => $m->id, 'kind' => 'seed', 'month' => now()->format('Y-m'), 'amount' => [500000, 1000000, 200000][$i % 3],
                    'method' => $i % 2 ? 'transfer' : 'paystack', 'reference' => 'RUACHSEED-DEMO'.$i, 'status' => 'paid', 'paid_at' => now()->subDays($i)]);
                \App\Models\Gift::create(['user_id' => $m->id, 'kind' => 'seed', 'month' => now()->subMonth()->format('Y-m'), 'amount' => 500000,
                    'method' => 'paystack', 'reference' => 'RUACHSEED-DEMOP'.$i, 'status' => 'paid', 'paid_at' => now()->subMonth()->addDays($i)]);
            }
            $awaiting = $members->get(8) ?? $student;
            \App\Models\Gift::create(['user_id' => $awaiting->id, 'kind' => 'seed', 'month' => now()->format('Y-m'), 'amount' => 500000, 'method' => 'transfer',
                'reference' => 'RUACHSEED-DEMOAW', 'status' => 'awaiting_confirmation', 'proof_path' => null]);

            $polls = app(\App\Services\CovenantPollService::class);
            foreach (range(6, 1) as $d) {
                $poll = $polls->open(\Carbon\CarbonImmutable::today()->subDays($d), false);
                foreach ($members as $i => $m) if (($i + $d) % 5 !== 0) $polls->answer($poll, $m, ($i + $d) % 4 !== 0);
            }
            $polls->open(\Carbon\CarbonImmutable::today(), false); // today's poll, for the demo student to answer
        }
    }
}
