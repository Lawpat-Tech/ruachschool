<?php

namespace Tests\Feature;

use App\Mail\OtpMail;
use App\Models\AudioMessage;
use App\Models\ClassSession;
use App\Models\Community;
use App\Models\Media;
use App\Models\Registration;
use App\Models\Setting;
use App\Models\SiteUpdate;
use App\Models\User;
use App\Models\JuniorStudent;
use App\Models\StudentGroup;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

class RuachFlowsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        Storage::fake('local');
    }

    private function superAdmin(): User { return User::role('super_admin')->first(); }

    private function student(array $attrs = []): User
    {
        $u = User::factory()->create($attrs + ['status' => 'active', 'level' => 1]);
        $u->assignRole('student');
        return $u;
    }

    private function applicant(array $over = []): array
    {
        return $over + [
            'first_name' => 'Grace', 'last_name' => 'Okafor', 'email' => 'Grace@Example.com', 'phone' => '+2348000000000',
            'country' => 'Nigeria', 'attendance_mode' => 'online', 'payment_method' => 'transfer', 'agree' => true,
        ];
    }

    public function test_public_info_shows_fee_and_three_camps(): void
    {
        $this->getJson('/api/info')->assertOk()
            ->assertJsonPath('registration_fee', 1000000)
            ->assertJsonCount(3, 'camps')
            ->assertJsonPath('camps.0.name', 'Alpha Camp')
            ->assertJsonPath('camps.1.name', 'Kratos Camp');
    }

    public function test_bank_transfer_registration_then_admin_confirmation_creates_student(): void
    {
        $ref = $this->postJson('/api/registrations', $this->applicant())->assertCreated()
            ->assertJsonPath('amount', 1000000)->json('reference');

        $this->post("/api/registrations/$ref/proof", ['proof' => UploadedFile::fake()->image('receipt.jpg')], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('status', 'awaiting_confirmation');

        $reg = Registration::where('reference', $ref)->first();
        $this->actingAs($this->superAdmin())->postJson("/api/admin/registrations/{$reg->id}/confirm")->assertOk();

        $user = User::where('email', 'grace@example.com')->first();
        $this->assertTrue($user->hasRole('student'));
        $this->assertSame('active', $user->status);
        $this->assertNotNull($user->matric_no);
        $this->assertSame(1, $user->level); // entered Alpha Camp
        $this->assertSame('paid', $reg->fresh()->status);
        $this->assertTrue(Community::where('cohort_id', $reg->cohort_id)->first()->members()->whereKey($user->id)->exists());
    }

    public function test_paystack_verify_marks_paid_only_when_paystack_confirms_amount(): void
    {
        Setting::put('paystack_secret_key', 'sk_test_x');
        $ref = $this->postJson('/api/registrations', $this->applicant(['payment_method' => 'paystack']))->json('reference');

        Http::fakeSequence('api.paystack.co/*')
            ->push(['status' => true, 'data' => ['status' => 'success', 'amount' => 500000]])   // underpaid
            ->push(['status' => true, 'data' => ['status' => 'success', 'amount' => 1000000]]);
        $this->postJson("/api/registrations/$ref/verify")->assertStatus(422);

        $this->postJson("/api/registrations/$ref/verify")->assertOk()->assertJsonPath('status', 'paid');
    }

    public function test_paystack_webhook_rejects_bad_signature_and_accepts_good_one(): void
    {
        Setting::put('paystack_secret_key', 'sk_test_x');
        $ref = $this->postJson('/api/registrations', $this->applicant(['payment_method' => 'paystack']))->json('reference');
        $payload = json_encode(['event' => 'charge.success', 'data' => ['reference' => $ref, 'amount' => 1000000]]);

        $this->call('POST', '/api/paystack/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => 'bad'], $payload)->assertStatus(401);
        $this->call('POST', '/api/paystack/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYSTACK_SIGNATURE' => hash_hmac('sha512', $payload, 'sk_test_x')], $payload)->assertOk();
        $this->assertSame('paid', Registration::where('reference', $ref)->value('status'));
    }

    public function test_otp_login_flow(): void
    {
        $student = $this->student(['email' => 'ada@example.com']);
        $code = null;
        $this->postJson('/api/auth/otp/request', ['email' => 'ada@example.com'])->assertOk();
        Mail::assertSent(OtpMail::class, function ($m) use (&$code) { $code = $m->code; return true; });

        $this->postJson('/api/auth/otp/verify', ['email' => 'ada@example.com', 'code' => $code === '000000' ? '111111' : '000000'])->assertStatus(422);
        $token = $this->postJson('/api/auth/otp/verify', ['email' => 'ada@example.com', 'code' => $code])->assertOk()->json('token');
        $this->withToken($token)->getJson('/api/auth/me')->assertOk()->assertJsonPath('id', $student->id);

        // A code cannot be reused.
        $this->postJson('/api/auth/otp/verify', ['email' => 'ada@example.com', 'code' => $code])->assertStatus(422);
    }

    public function test_otp_is_not_sent_to_unknown_email_but_response_is_identical(): void
    {
        $this->postJson('/api/auth/otp/request', ['email' => 'nobody@example.com'])->assertOk();
        Mail::assertNothingSent();
    }

    public function test_live_class_link_only_on_the_day_and_records_attendance(): void
    {
        $s = $this->student();
        $today = ClassSession::create(['title' => 'Encounter', 'held_on' => today(), 'live_url' => 'https://zoom.us/j/1']);
        $later = ClassSession::create(['title' => 'Later', 'held_on' => today()->addWeek(), 'live_url' => 'https://zoom.us/j/2']);

        $this->actingAs($s)->getJson('/api/student/classes')->assertOk()->assertJsonMissing(['live_url' => 'https://zoom.us/j/1']);
        $this->actingAs($s)->postJson("/api/student/classes/{$later->id}/join")->assertForbidden();
        $this->actingAs($s)->postJson("/api/student/classes/{$today->id}/join")->assertOk()->assertJsonPath('live_url', 'https://zoom.us/j/1');
        $this->assertDatabaseHas('attendances', ['user_id' => $s->id, 'class_session_id' => $today->id]);
    }

    public function test_audio_messages_lock_by_level(): void
    {
        Storage::disk('local')->put('audio/a.mp3', 'x');
        $media = Media::create(['type' => 'audio', 'disk' => 'local', 'path' => 'audio/a.mp3', 'mime' => 'audio/mpeg']);
        $open = AudioMessage::create(['title' => 'Open', 'media_id' => $media->id, 'required_level' => 1, 'published_at' => now()]);
        $locked = AudioMessage::create(['title' => 'Deep', 'media_id' => $media->id, 'required_level' => 3, 'published_at' => now()]);
        $s = $this->student(['level' => 1]);

        $list = $this->actingAs($s)->getJson('/api/student/audio')->assertOk()->json();
        $this->assertFalse(collect($list)->firstWhere('id', $open->id)['locked']);
        $this->assertTrue(collect($list)->firstWhere('id', $locked->id)['locked']);

        $this->actingAs($s)->getJson("/api/student/audio/{$locked->id}/play")->assertForbidden();
        $url = $this->actingAs($s)->getJson("/api/student/audio/{$open->id}/play")->assertOk()->json('playback.url');
        $this->get($url)->assertOk();                        // signed link works
        $this->get(preg_replace('/signature=\w+/', 'signature=x', $url))->assertForbidden(); // tampered link fails

        $s->update(['level' => 3]);
        $this->actingAs($s->fresh())->getJson("/api/student/audio/{$locked->id}/play")->assertOk();
    }

    public function test_pastor_sees_only_assigned_students(): void
    {
        $pastor = User::factory()->create(['status' => 'active']); $pastor->assignRole('pastor');
        $mine = $this->student(['pastor_id' => $pastor->id]);
        $other = $this->student();

        $ids = collect($this->actingAs($pastor)->getJson('/api/pastor/students')->assertOk()->json('data'))->pluck('id');
        $this->assertEquals([$mine->id], $ids->all());
        $this->actingAs($pastor)->getJson("/api/pastor/students/{$other->id}")->assertNotFound();
        $this->actingAs($pastor)->patchJson("/api/pastor/students/{$mine->id}/level", ['level' => 2])->assertOk();
        $this->actingAs($pastor)->getJson('/api/admin/stats')->assertForbidden();
    }

    public function test_roles_and_permissions_are_enforced_and_assignable_by_super_admin(): void
    {
        $admin = User::factory()->create(['status' => 'active']); $admin->assignRole('admin');
        $this->actingAs($admin)->getJson('/api/admin/registrations')->assertOk();
        $this->actingAs($admin)->getJson('/api/admin/settings')->assertForbidden();
        $this->actingAs($admin)->getJson('/api/admin/site-updates')->assertForbidden();
        $this->actingAs($admin)->putJson("/api/admin/users/{$admin->id}/access", ['roles' => ['super_admin']])->assertForbidden();

        $this->actingAs($this->superAdmin())->putJson("/api/admin/users/{$admin->id}/access", ['permissions' => ['settings.manage']])->assertOk();
        $this->actingAs($admin->fresh())->getJson('/api/admin/settings')->assertOk();

        $student = $this->student();
        $this->actingAs($student)->getJson('/api/admin/stats')->assertForbidden();
    }

    public function test_settings_mask_secrets(): void
    {
        $sa = $this->superAdmin();
        $this->actingAs($sa)->putJson('/api/admin/settings', ['paystack_secret_key' => 'sk_live_abcdef1234'])->assertOk()
            ->assertJsonPath('paystack_secret_key', '••••••1234');
        $this->actingAs($sa)->putJson('/api/admin/settings', ['paystack_secret_key' => '••••••1234'])->assertOk();
        $this->assertSame('sk_live_abcdef1234', Setting::get('paystack_secret_key'));
        $this->actingAs($sa)->putJson('/api/admin/settings', ['youtube_enabled' => true])->assertStatus(422);
    }

    public function test_fellows_community_is_for_fellows_and_ministers_with_likes_and_comments(): void
    {
        $fellows = Community::where('slug', 'fellows')->first();
        $this->actingAs($this->student())->getJson("/api/communities/{$fellows->id}/posts")->assertForbidden();

        $fellow = $this->student(['status' => 'fellow']);
        $postId = $this->actingAs($fellow)->postJson("/api/communities/{$fellows->id}/posts", ['body' => 'Shalom, Fellows', 'category' => 'testimony'])
            ->assertCreated()->assertJsonPath('category', 'testimony')->json('id');

        $pastor = User::factory()->create(['status' => 'active']); $pastor->assignRole('pastor');
        $this->actingAs($pastor)->postJson("/api/posts/$postId/like")->assertOk()->assertJsonPath('liked', true)->assertJsonPath('likes_count', 1);
        $this->actingAs($fellow)->postJson("/api/posts/$postId/like")->assertOk()->assertJsonPath('likes_count', 2);
        $this->actingAs($fellow)->postJson("/api/posts/$postId/like")->assertOk()->assertJsonPath('liked', false)->assertJsonPath('likes_count', 1);
        $this->actingAs($pastor)->postJson("/api/posts/$postId/comments", ['body' => 'Amen!'])->assertCreated()->assertJsonPath('comments_count', 1);

        $feed = $this->actingAs($pastor)->getJson("/api/communities/{$fellows->id}/posts")->assertOk();
        $feed->assertJsonPath('data.0.liked', true)->assertJsonPath('data.0.comments.0.body', 'Amen!');
        $this->actingAs($pastor)->getJson("/api/communities/{$fellows->id}/posts?after=$postId")->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($pastor)->getJson("/api/communities/{$fellows->id}/members")->assertOk();
    }

    public function test_group_pastor_sees_students_in_their_group(): void
    {
        $pastor = User::factory()->create(['status' => 'active']); $pastor->assignRole('pastor');
        $sa = $this->superAdmin();
        $groupId = $this->actingAs($sa)->postJson('/api/admin/groups', ['name' => 'Group A', 'pastor_id' => $pastor->id])->assertSuccessful()->json('id');
        $inGroup = $this->student(); $outside = $this->student();
        $this->actingAs($sa)->postJson("/api/admin/groups/$groupId/assign", ['student_ids' => [$inGroup->id]])->assertOk()->assertJsonPath('updated', 1);

        $ids = collect($this->actingAs($pastor)->getJson('/api/pastor/students')->json('data'))->pluck('id')->all();
        $this->assertEquals([$inGroup->id], $ids);
        $this->assertSame($pastor->id, $inGroup->fresh()->pastor_id);
        $this->actingAs($inGroup->fresh())->getJson('/api/auth/me')->assertJsonPath('group.name', 'Group A')->assertJsonPath('pastor.id', $pastor->id);
    }

    public function test_returning_student_registration_requires_first_year(): void
    {
        $this->postJson('/api/registrations', $this->applicant(['is_returning' => true]))->assertStatus(422)->assertJsonValidationErrors('first_attended_year');
        $ref = $this->postJson('/api/registrations', $this->applicant(['is_returning' => true, 'first_attended_year' => 2024]))->assertCreated()->json('reference');
        $reg = Registration::where('reference', $ref)->first();
        $this->assertTrue((bool) $reg->is_returning);
        $this->actingAs($this->superAdmin())->postJson("/api/admin/registrations/{$reg->id}/confirm")->assertOk();
        $u = User::where('email', 'grace@example.com')->first();
        $this->assertTrue($u->is_returning);
        $this->assertSame(2024, $u->first_attended_year);
    }


    public function test_enrolment_places_student_in_numbered_group_with_its_pastor(): void
    {
        Setting::put('group_capacity', 2);
        $pastor = User::factory()->create(); $pastor->assignRole('pastor');
        $sa = $this->superAdmin();
        $names = [];
        foreach (['a', 'b', 'c'] as $x) {
            $ref = $this->postJson('/api/registrations', $this->applicant(['email' => "$x@example.com"]))->json('reference');
            $reg = Registration::where('reference', $ref)->first();
            $this->actingAs($sa)->postJson("/api/admin/registrations/{$reg->id}/confirm")->assertOk();
            $names[] = User::where('email', "$x@example.com")->first()->group?->name;
            if ($x === 'a') StudentGroup::where('number', 1)->update(['pastor_id' => $pastor->id]);
        }
        $this->assertSame(['Group 1', 'Group 1', 'Group 2'], $names);
        $this->assertSame($pastor->id, User::where('email', 'b@example.com')->first()->pastor_id);
    }

    public function test_group_assistant_sees_group_students(): void
    {
        $pastor = User::factory()->create(); $pastor->assignRole('pastor');
        $assistant = User::factory()->create(); $assistant->assignRole('pastor');
        $id = $this->actingAs($this->superAdmin())->postJson('/api/admin/groups', ['pastor_id' => $pastor->id, 'assistant_ids' => [$assistant->id]])
            ->assertSuccessful()->assertJsonPath('name', 'Group 1')->json('id');
        $s = $this->student(['group_id' => $id]);
        $ids = collect($this->actingAs($assistant)->getJson('/api/pastor/students')->json('data'))->pluck('id')->all();
        $this->assertEquals([$s->id], $ids);
        $this->actingAs($assistant)->getJson('/api/pastor/groups')->assertJsonPath('0.my_role', 'Assistant');
    }

    public function test_junior_registration_enrols_each_child(): void
    {
        $payload = [
            'guardian_first_name' => 'Ada', 'guardian_last_name' => 'Eze', 'guardian_email' => 'ada@example.com', 'guardian_phone' => '+2348011111111',
            'guardian_relationship' => 'Mother', 'country' => 'Nigeria', 'attendance_mode' => 'onsite', 'payment_method' => 'transfer', 'agree' => true,
            'children' => [
                ['first_name' => 'Ife', 'last_name' => 'Eze', 'date_of_birth' => now()->subYears(10)->toDateString()],
                ['first_name' => 'Tobi', 'last_name' => 'Eze', 'date_of_birth' => now()->subYears(17)->toDateString()],
            ],
        ];
        $bad = $payload; $bad['children'][0]['date_of_birth'] = now()->subYears(7)->toDateString();
        $this->postJson('/api/registrations/junior', $bad)->assertStatus(422)->assertJsonValidationErrors('children.0.date_of_birth');

        $res = $this->postJson('/api/registrations/junior', $payload)->assertCreated()->assertJsonPath('amount', 2000000);
        $reg = Registration::where('reference', $res->json('reference'))->first();
        $this->actingAs($this->superAdmin())->postJson("/api/admin/registrations/{$reg->id}/confirm")->assertOk();
        $this->assertEquals(['9-12', '17-20'], JuniorStudent::orderBy('id')->pluck('age_group')->all());
        $this->assertNull(User::where('email', 'ada@example.com')->first(), 'Junior registration must not create an adult account');

        $jm = User::factory()->create(); $jm->assignRole('junior_minister');
        $this->actingAs($jm)->getJson('/api/junior/students')->assertOk()->assertJsonCount(2, 'data');
        $this->actingAs($this->student())->getJson('/api/junior/students')->assertForbidden();
    }

    public function test_student_requests_seraph_and_baptism_and_is_notified(): void
    {
        $s = $this->student();
        $this->actingAs($s)->putJson('/api/me/involvement/seraph', ['area' => 'instrument'])->assertStatus(422);
        $this->actingAs($s)->putJson('/api/me/involvement/seraph', ['area' => 'both', 'instruments' => 'Drums', 'voice_part' => 'Tenor'])->assertCreated();
        $id = $this->actingAs($s)->putJson('/api/me/involvement/baptism', ['previously_baptized' => 'never'])->assertCreated()->json('id');
        $this->actingAs($s)->getJson('/api/me/involvement')->assertJsonPath('seraph.status', 'pending');

        $this->actingAs($this->superAdmin())->patchJson("/api/admin/involvement/$id", ['status' => 'accepted'])->assertOk();
        $this->actingAs($s)->getJson('/api/notifications')->assertJsonPath('unread', 1)->assertJsonPath('data.0.kind', 'involvement');
    }

    public function test_likes_comments_and_mentions_notify_the_right_people(): void
    {
        $fellows = Community::where('slug', 'fellows')->first();
        $a = $this->student(['status' => 'fellow', 'name' => 'Ada Obi']);
        $b = $this->student(['status' => 'fellow', 'name' => 'Bola Ade']);
        $c = $this->student(['status' => 'fellow', 'name' => 'Chidi Eze']);
        $fellows->members()->attach([$a->id, $b->id, $c->id]);

        $postId = $this->actingAs($a)->postJson("/api/communities/{$fellows->id}/posts", ['body' => 'Hello @Chidi Eze!', 'mentions' => [$c->id]])
            ->assertCreated()->assertJsonPath('mentions.0.id', $c->id)->json('id');
        $this->actingAs($b)->postJson("/api/posts/$postId/like")->assertOk();
        $this->actingAs($b)->postJson("/api/posts/$postId/like"); // unlike
        $this->actingAs($b)->postJson("/api/posts/$postId/like"); // like again: no second notice
        $commentId = $this->actingAs($b)->postJson("/api/posts/$postId/comments", ['body' => 'Amen'])->assertCreated()->json('id');
        $this->actingAs($a)->postJson("/api/comments/$commentId/like")->assertOk()->assertJsonPath('likes_count', 1);
        $this->actingAs($a)->postJson("/api/posts/$postId/like"); // own post: no notice

        $kinds = fn ($u) => collect($this->actingAs($u)->getJson('/api/notifications')->json('data'))->pluck('kind')->sort()->values()->all();
        $this->assertEquals(['post_commented', 'post_liked'], $kinds($a));
        $this->assertEquals(['comment_liked'], $kinds($b));
        $this->assertEquals(['mentioned_post'], $kinds($c));
        $this->actingAs($a)->postJson('/api/notifications/read')->assertJsonPath('unread', 0);
    }

    public function test_profile_picture_and_up_to_four_photos(): void
    {
        Storage::fake('local');
        $s = $this->student();
        $this->actingAs($s)->post('/api/me/avatar', ['avatar' => UploadedFile::fake()->image('me.jpg')], ['Accept' => 'application/json'])->assertOk();
        $url = $this->actingAs($s)->getJson('/api/auth/me')->json('avatar_url');
        $this->assertNotNull($url);
        $this->get($url)->assertOk();
        foreach (range(1, 4) as $i) $this->actingAs($s)->post('/api/me/photos', ['photo' => UploadedFile::fake()->image("p$i.jpg")], ['Accept' => 'application/json'])->assertCreated();
        $this->actingAs($s)->post('/api/me/photos', ['photo' => UploadedFile::fake()->image('p5.jpg')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->actingAs($s)->getJson('/api/auth/me')->assertJsonCount(4, 'photos');
    }

    public function test_accountability_groups_of_five_and_leader_rotation(): void
    {
        $pastor = User::factory()->create(); $pastor->assignRole('pastor');
        $group = StudentGroup::create(['name' => 'Group 1', 'number' => 1, 'pastor_id' => $pastor->id]);
        $students = collect(range(1, 12))->map(fn ($i) => $this->student(['group_id' => $group->id, 'name' => "Student $i", 'occupation' => 'Teacher']));

        $this->actingAs($pastor)->postJson("/api/pastor/groups/{$group->id}/accountability/form")->assertOk()->assertJsonPath('placed', 12);
        $res = $this->actingAs($pastor)->getJson("/api/pastor/groups/{$group->id}/accountability")->assertOk();
        $this->assertEquals([5, 5, 2], collect($res->json('accountability_groups'))->map(fn ($g) => count($g['members']))->all());
        $ag = \App\Models\AccountabilityGroup::orderBy('number')->first();
        $firstLeader = $ag->leader_id;
        $this->assertNotNull($firstLeader);

        $me = User::find($ag->members()->where('id', '!=', $firstLeader)->value('id'));
        $this->actingAs($me)->getJson('/api/me/accountability')->assertOk()
            ->assertJsonPath('leader_id', $firstLeader)->assertJsonCount(5, 'members')->assertJsonPath('members.0.is_leader', true)
            ->assertJsonPath('members.0.occupation', 'Teacher');

        // Not due yet: nothing changes. After 4 weeks: the next member leads and members are told.
        $this->assertSame(0, app(\App\Services\AccountabilityService::class)->rotateDue());
        \App\Models\AccountabilityGroup::query()->update(['leader_since' => now()->subDays(28)->toDateString()]);
        $this->artisan('ruach:rotate-accountability')->assertSuccessful();
        $this->assertNotEquals($firstLeader, $ag->fresh()->leader_id);
        $this->assertSame(1, $me->unreadNotifications()->count());

        $other = User::factory()->create(); $other->assignRole('pastor');
        $this->actingAs($other)->getJson("/api/pastor/groups/{$group->id}/accountability")->assertForbidden();
    }

    public function test_student_can_submit_article_testimony_and_it_is_hidden_until_approved(): void
    {
        $s = $this->student();
        $id = $this->actingAs($s)->postJson('/api/student/testimonies', ['type' => 'article', 'title' => 'Healed', 'body' => 'Glory!'])->assertCreated()->json('id');
        $this->getJson('/api/testimonies')->assertJsonCount(0, 'data');
        $this->actingAs($this->superAdmin())->patchJson("/api/admin/testimonies/$id", ['status' => 'approved'])->assertOk();
        $this->getJson('/api/testimonies')->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Healed');
    }

    public function test_site_update_chunked_upload_apply_and_rollback(): void
    {
        $target = storage_path('framework/testing/site-'.uniqid());
        File::ensureDirectoryExists("$target/pages");
        file_put_contents("$target/index.html", 'OLD HOME');
        file_put_contents("$target/.env", 'SECRET=1');
        config(['ruach.updates.target_path' => $target, 'ruach.updates.chunk_size' => 200]);

        $zipPath = tempnam(sys_get_temp_dir(), 'upd').'.zip';
        $zip = new ZipArchive(); $zip->open($zipPath, ZipArchive::CREATE);
        $zip->addFromString('site/index.html', 'NEW HOME '.str_repeat('x', 300)); // common root "site/" is stripped
        $zip->addFromString('site/pages/new.html', 'NEW PAGE');
        $zip->close();
        $bytes = file_get_contents($zipPath);

        $sa = $this->superAdmin();
        $u = $this->actingAs($sa)->postJson('/api/admin/site-updates', ['label' => 'v2', 'file_name' => 'v2.zip', 'size' => strlen($bytes)])->assertCreated()->json();
        foreach (str_split($bytes, 200) as $i => $part) {
            $tmp = tempnam(sys_get_temp_dir(), 'c'); file_put_contents($tmp, $part);
            $this->actingAs($sa)->post("/api/admin/site-updates/{$u['id']}/chunk",
                ['index' => $i, 'chunk' => new UploadedFile($tmp, "$i.part", null, null, true)], ['Accept' => 'application/json'])->assertOk();
        }
        $this->actingAs($sa)->postJson("/api/admin/site-updates/{$u['id']}/complete")->assertOk()->assertJsonPath('status', 'uploaded');
        $this->assertSame('OLD HOME', file_get_contents("$target/index.html")); // nothing changes until Apply

        $this->actingAs($sa)->postJson("/api/admin/site-updates/{$u['id']}/apply")->assertOk()->assertJsonPath('status', 'applied');
        $this->assertStringStartsWith('NEW HOME', file_get_contents("$target/index.html"));
        $this->assertSame('NEW PAGE', file_get_contents("$target/pages/new.html"));
        $this->assertSame('SECRET=1', file_get_contents("$target/.env"));

        $this->actingAs($sa)->postJson("/api/admin/site-updates/{$u['id']}/rollback")->assertOk()->assertJsonPath('status', 'rolled_back');
        $this->assertSame('OLD HOME', file_get_contents("$target/index.html"));
        $this->assertFileDoesNotExist("$target/pages/new.html");

        File::deleteDirectory($target);
    }

    public function test_site_update_rejects_zip_slip_and_protected_paths(): void
    {
        $target = storage_path('framework/testing/site-'.uniqid());
        File::ensureDirectoryExists($target);
        config(['ruach.updates.target_path' => $target]);
        $sa = $this->superAdmin();

        foreach (['../evil.php' => 'Unsafe path', '.env' => 'protected path'] as $name => $err) {
            $zipPath = tempnam(sys_get_temp_dir(), 'bad').'.zip';
            $zip = new ZipArchive(); $zip->open($zipPath, ZipArchive::CREATE);
            $zip->addFromString($name, 'x'); $zip->addFromString('ok.txt', 'y'); $zip->close();
            $bytes = file_get_contents($zipPath);
            $u = $this->actingAs($sa)->postJson('/api/admin/site-updates', ['label' => 'bad', 'file_name' => 'bad.zip', 'size' => strlen($bytes)])->json();
            $tmp = tempnam(sys_get_temp_dir(), 'c'); file_put_contents($tmp, $bytes);
            $this->actingAs($sa)->post("/api/admin/site-updates/{$u['id']}/chunk", ['index' => 0, 'chunk' => new UploadedFile($tmp, '0.part', null, null, true)], ['Accept' => 'application/json']);
            $msg = $this->actingAs($sa)->postJson("/api/admin/site-updates/{$u['id']}/complete")->assertStatus(422)->json('message');
            $this->assertStringContainsString($err, $msg);
            $this->assertSame('failed', SiteUpdate::find($u['id'])->status);
        }
        $this->assertFileDoesNotExist(dirname($target).'/evil.php');
        File::deleteDirectory($target);
    }

    // ---- Messages, birthdays, audio, quizzes, ministers, switches -------------------------------

    private function groupWithPastor(int $n = 1): array
    {
        $pastor = User::factory()->create(['name' => "Pastor $n"]); $pastor->assignRole('pastor');
        $group = StudentGroup::create(['name' => "Group $n", 'number' => $n, 'pastor_id' => $pastor->id]);
        return [$pastor, $group];
    }

    public function test_group_pastor_sends_prayer_intention_by_email_sms_whatsapp_and_inbox(): void
    {
        \App\Support\Feature::set(['channel_sms' => true, 'channel_whatsapp' => true]);
        [$pastor, $group] = $this->groupWithPastor(1);
        [, $other] = $this->groupWithPastor(2);
        $mine = $this->student(['group_id' => $group->id, 'phone' => '08031234567', 'whatsapp' => '+2348180000000']);
        $noPhone = $this->student(['group_id' => $group->id, 'phone' => null]);
        $outsider = $this->student(['group_id' => $other->id]);

        $res = $this->actingAs($pastor)->postJson('/api/send/messages', [
            'kind' => 'prayer', 'audience' => 'group', 'audience_id' => $group->id, 'title' => 'Alpha Camp — Day 1',
            'body' => 'Pray for open heavens over the camp.', 'prayer_date' => now()->toDateString(), 'channels' => ['email', 'sms', 'whatsapp'],
        ])->assertCreated()->assertJsonPath('recipients_count', 2);
        $id = $res->json('id');

        Mail::assertSent(\App\Mail\RuachMessageMail::class, 2);
        $rec = \App\Models\MessageRecipient::where('message_id', $id)->where('user_id', $mine->id)->first();
        $this->assertSame(['inapp' => 'sent', 'email' => 'sent', 'sms' => 'sent', 'whatsapp' => 'sent'], $rec->status);
        $this->assertSame('skipped', \App\Models\MessageRecipient::where('message_id', $id)->where('user_id', $noPhone->id)->first()->status['sms']);
        $this->assertSame(1, $mine->unreadNotifications()->where('data->kind', 'message')->count());

        // The link opens the message on the dashboard, which marks it read.
        $this->actingAs($mine)->getJson('/api/me/messages/unread')->assertJsonPath('count', 1);
        $this->actingAs($mine)->getJson("/api/me/messages/$id")->assertOk()->assertJsonPath('title', 'Alpha Camp — Day 1');
        $this->actingAs($mine)->getJson('/api/me/messages/unread')->assertJsonPath('count', 0);
        $this->actingAs($outsider)->getJson("/api/me/messages/$id")->assertNotFound();

        // A pastor cannot message a group they do not oversee.
        $this->actingAs($pastor)->postJson('/api/send/messages', ['kind' => 'announcement', 'audience' => 'group', 'audience_id' => $other->id, 'title' => 'Hi'])->assertForbidden();
        $this->actingAs($pastor)->postJson('/api/send/messages', ['kind' => 'announcement', 'audience' => 'all', 'title' => 'Hi'])->assertUnprocessable();
    }

    public function test_switched_off_channels_are_not_used_and_flyers_and_forms_need_their_attachment(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        $this->student(['group_id' => $group->id, 'phone' => '08031234567']);
        // SMS and WhatsApp are off by default until a provider is set up.
        $this->actingAs($pastor)->postJson('/api/send/messages', ['kind' => 'announcement', 'audience' => 'group', 'audience_id' => $group->id,
            'title' => 'No class next week', 'channels' => ['sms', 'whatsapp', 'email']])->assertCreated()->assertJsonPath('channels', ['inapp', 'email']);

        $this->actingAs($pastor)->postJson('/api/send/messages', ['kind' => 'flyer', 'audience' => 'group', 'audience_id' => $group->id, 'title' => 'Kratos Camp'])
            ->assertUnprocessable()->assertJsonValidationErrors('flyer');
        $res = $this->actingAs($pastor)->post('/api/send/messages', ['kind' => 'flyer', 'audience' => 'group', 'audience_id' => $group->id, 'title' => 'Kratos Camp',
            'flyer' => UploadedFile::fake()->image('flyer.jpg', 800, 1000)], ['Accept' => 'application/json'])->assertCreated();
        $this->get($res->json('flyer_url'))->assertOk();

        // Office: camp feedback form to every student.
        $this->actingAs($this->superAdmin())->postJson('/api/send/messages', ['kind' => 'form', 'audience' => 'all', 'title' => 'Alpha Camp feedback'])
            ->assertJsonValidationErrors('link_url');
        $this->actingAs($this->superAdmin())->postJson('/api/send/messages', ['kind' => 'form', 'audience' => 'all', 'title' => 'Alpha Camp feedback',
            'link_url' => 'https://forms.gle/example'])->assertCreated()->assertJsonPath('recipients_count', User::role('student')->where('status', 'active')->count());

        // Turning off pastor messages blocks pastors only.
        \App\Support\Feature::set(['pastor_messages' => false]);
        $this->actingAs($pastor)->postJson('/api/send/messages', ['kind' => 'announcement', 'audience' => 'group', 'audience_id' => $group->id, 'title' => 'x'])->assertForbidden();
    }

    public function test_scheduled_prayer_intentions_go_out_when_due(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        $s = $this->student(['group_id' => $group->id]);
        $id = $this->actingAs($pastor)->postJson('/api/send/messages', ['kind' => 'prayer', 'audience' => 'group', 'audience_id' => $group->id,
            'title' => 'Day 2', 'scheduled_for' => now()->addHour()->toIso8601String()])->assertCreated()->assertJsonPath('status', 'scheduled')->json('id');
        $this->assertSame(0, \App\Models\MessageRecipient::count());
        $this->travel(2)->hours();
        $this->artisan('ruach:send-scheduled')->assertSuccessful();
        $this->assertSame('sent', \App\Models\Message::find($id)->status);
        $this->assertTrue(\App\Models\MessageRecipient::where('user_id', $s->id)->exists());
    }

    public function test_only_super_admin_switches_features_and_switches_take_effect(): void
    {
        $admin = User::factory()->create(); $admin->assignRole('admin'); $admin->givePermissionTo('users.manage', 'dashboard.admin');
        $this->actingAs($admin)->putJson('/api/admin/settings/features', ['features' => ['quizzes' => false]])->assertForbidden();
        $this->actingAs($this->superAdmin())->getJson('/api/admin/settings')->assertOk()->assertJsonFragment(['key' => 'quizzes', 'enabled' => true]);
        $this->actingAs($this->superAdmin())->putJson('/api/admin/settings/features', ['features' => ['quizzes' => false, 'nonsense' => true]])->assertOk();
        $this->assertFalse(\App\Support\Feature::on('quizzes'));
        $this->actingAs($this->student())->getJson('/api/me/quizzes')->assertForbidden();
        $this->getJson('/api/info')->assertJsonPath('features.quizzes', false);
    }

    public function test_birthdays_for_group_members_pastor_and_saturday_celebration(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2027-03-06 07:00')); // a Saturday
        [$pastor, $group] = $this->groupWithPastor(1);
        $cohort = \App\Models\Cohort::first();
        $a = $this->student(['group_id' => $group->id, 'cohort_id' => $cohort->id, 'name' => 'Ada Birthday', 'date_of_birth' => '1990-03-08']);
        $b = $this->student(['group_id' => $group->id, 'cohort_id' => $cohort->id, 'name' => 'Ben Later', 'date_of_birth' => '1985-03-25']);
        $this->student(['group_id' => $group->id, 'name' => 'No Date']);

        $res = $this->actingAs($b)->getJson('/api/me/birthdays')->assertOk();
        $this->assertSame(['Ada Birthday', 'Ben Later'], collect($res->json())->pluck('name')->all());
        $this->assertSame('8 Mar', $res->json('0.day'));
        $this->assertArrayNotHasKey('date_of_birth', $res->json('0')); // the year is never shown
        $this->actingAs($pastor)->getJson('/api/send/birthdays')->assertOk()->assertJsonCount(2)->assertJsonPath('0.group', 'Group 1');

        $community = Community::where('cohort_id', $cohort->id)->first();
        $this->artisan('ruach:birthdays')->assertSuccessful();
        $post = \App\Models\CommunityPost::where('community_id', $community->id)->where('category', 'birthday')->first();
        $this->assertNotNull($post);
        $this->assertSame(['Ada Birthday'], collect($post->celebrants)->pluck('name')->all()); // Ben is outside this week
        $this->actingAs($a)->getJson("/api/communities/{$community->id}/birthdays")->assertOk()->assertJsonCount(2);
        $this->artisan('ruach:birthdays'); // not posted twice
        $this->assertSame(1, \App\Models\CommunityPost::where('community_id', $community->id)->where('category', 'birthday')->count());
    }

    public function test_group_audio_reaches_only_its_group_and_office_audio_reaches_all(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        [, $other] = $this->groupWithPastor(2);
        $mine = $this->student(['group_id' => $group->id]);
        $outsider = $this->student(['group_id' => $other->id]);

        $this->actingAs($pastor)->post('/api/send/audio', ['title' => 'Group 1 prayer session', 'student_group_id' => $group->id,
            'file' => UploadedFile::fake()->create('prayer.mp3', 500, 'audio/mpeg')], ['Accept' => 'application/json'])->assertCreated();
        $this->actingAs($pastor)->post('/api/send/audio', ['title' => 'x', 'student_group_id' => $other->id,
            'file' => UploadedFile::fake()->create('x.mp3', 50, 'audio/mpeg')], ['Accept' => 'application/json'])->assertForbidden();
        $this->actingAs($this->superAdmin())->post('/api/send/audio', ['title' => 'For every group',
            'file' => UploadedFile::fake()->create('all.mp3', 50, 'audio/mpeg')], ['Accept' => 'application/json'])->assertCreated();

        $titles = fn ($u) => collect($this->actingAs($u)->getJson('/api/student/audio')->json())->pluck('title');
        $this->assertTrue($titles($mine)->contains('Group 1 prayer session'));
        $this->assertTrue($titles($mine)->contains('For every group'));
        $this->assertFalse($titles($outsider)->contains('Group 1 prayer session'));
        $this->assertTrue($titles($outsider)->contains('For every group'));
        $this->assertSame(1, $mine->unreadNotifications()->where('data->kind', 'audio')->count() >= 1 ? 1 : 0);
    }

    public function test_student_quiz_and_accountability_quiz_once_per_accountability_group(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        $s1 = $this->student(['group_id' => $group->id]);
        $s2 = $this->student(['group_id' => $group->id]);
        app(\App\Services\AccountabilityService::class)->form($group); $s1->refresh(); $s2->refresh();
        $questions = [['question' => 'Who is the Spirit of truth?', 'options' => ['The Holy Spirit', 'An angel'], 'answer' => 0],
            ['question' => 'Ruach means?', 'options' => ['Fire', 'Breath / Spirit', 'Water'], 'answer' => 1]];

        $quiz = $this->actingAs($this->superAdmin())->postJson('/api/send/quizzes', ['title' => 'Week 4 quiz', 'audience' => 'students',
            'is_published' => true, 'questions' => $questions])->assertCreated()->json('id');
        $this->actingAs($s1)->getJson("/api/me/quizzes/$quiz")->assertOk()->assertJsonMissingPath('questions.0.answer');
        $qids = \App\Models\QuizQuestion::where('quiz_id', $quiz)->orderBy('position')->pluck('id');
        $this->actingAs($s1)->postJson("/api/me/quizzes/$quiz", ['answers' => [$qids[0] => 0, $qids[1] => 2]])->assertCreated()->assertJsonPath('score', 1);
        $this->actingAs($s1)->postJson("/api/me/quizzes/$quiz", ['answers' => []])->assertUnprocessable();
        $this->actingAs($s1)->getJson("/api/me/quizzes/$quiz")->assertJsonPath('questions.1.answer', 1);
        $this->actingAs($s2)->postJson("/api/me/quizzes/$quiz", ['answers' => [$qids[0] => 0, $qids[1] => 1]])->assertJsonPath('score', 2);

        $ag = $this->actingAs($pastor)->postJson('/api/send/quizzes', ['title' => 'Accountability quiz', 'audience' => 'accountability',
            'student_group_id' => $group->id, 'is_published' => true, 'questions' => $questions])->assertCreated()->json('id');
        $agq = \App\Models\QuizQuestion::where('quiz_id', $ag)->orderBy('position')->pluck('id');
        $this->actingAs($s1)->postJson("/api/me/quizzes/$ag", ['answers' => [$agq[0] => 0, $agq[1] => 1]])->assertCreated();
        $this->actingAs($s2)->postJson("/api/me/quizzes/$ag", ['answers' => []])->assertUnprocessable(); // same accountability group
        $this->actingAs($s2)->getJson('/api/me/quizzes')->assertJsonFragment(['by' => $s1->name]);
        $this->actingAs($pastor)->getJson("/api/send/quizzes/$ag/results")->assertOk()->assertJsonCount(1, 'attempts');
    }

    public function test_student_applies_to_be_ruach_minister_and_admin_makes_them_one(): void
    {
        $s = $this->student(['matric_no' => 'RS/26/00099']);
        $this->actingAs($s)->putJson('/api/me/involvement/minister', ['role' => 'group_pastor', 'calling' => 'I have served in prayer ministry for six years.',
            'availability' => 'Saturdays and Wednesday evenings'])->assertJsonValidationErrors('agree');
        $this->actingAs($s)->putJson('/api/me/involvement/minister', ['role' => 'assistant', 'calling' => 'I have served in prayer ministry for six years.',
            'availability' => 'Saturdays', 'agree' => true])->assertCreated();

        // A brand-new pastor account (never a student) is refused, except when the Super Admin adds one.
        $admin = User::factory()->create(); $admin->assignRole('admin'); $admin->givePermissionTo('users.manage', 'dashboard.admin');
        $this->actingAs($admin)->postJson('/api/admin/users', ['name' => 'New Pastor', 'email' => 'np@example.com', 'password' => 'Password!1', 'roles' => ['pastor']])
            ->assertStatus(422);
        [, $group] = $this->groupWithPastor(1);
        $this->actingAs($this->superAdmin())->postJson("/api/admin/users/{$s->id}/make-minister", ['role' => 'pastor', 'group_id' => $group->id, 'as' => 'assistant'])->assertOk();
        $s->refresh();
        $this->assertTrue($s->hasRole('pastor'));
        $this->assertSame('RS/26/00099', $s->matric_no);
        $this->assertTrue($group->assistants()->whereKey($s->id)->exists());
        $this->assertSame('accepted', $s->involvements()->where('type', 'minister')->value('status'));
    }

    // ---- Attendance register, collectibles, giving, Covenant time poll, analytics ----------------

    public function test_register_marks_present_late_absent_and_late_still_counts_as_attended(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        [, $other] = $this->groupWithPastor(2);
        $a = $this->student(['group_id' => $group->id, 'name' => 'Ada']);
        $b = $this->student(['group_id' => $group->id, 'name' => 'Bola']);
        $c = $this->student(['group_id' => $group->id, 'name' => 'Chidi']);
        $sat1 = '2026-12-05'; $sat2 = '2026-12-12';

        $this->actingAs($pastor)->getJson("/api/pastor/register?group_id={$group->id}&date=$sat1")->assertOk()
            ->assertJsonPath('late_after', '07:10')->assertJsonCount(3, 'students');
        $this->actingAs($pastor)->postJson('/api/pastor/register', ['group_id' => $group->id, 'date' => $sat1, 'marks' => [
            ['user_id' => $a->id, 'status' => 'present', 'arrived_at' => '06:25'],
            ['user_id' => $b->id, 'status' => 'present', 'arrived_at' => '07:25'], // after 7:10 → late
            ['user_id' => $c->id, 'status' => 'absent'],
        ]])->assertOk()->assertJsonPath('saved.1.status', 'late')->assertJsonPath('counts.late', 1);
        $this->actingAs($pastor)->postJson('/api/pastor/register', ['group_id' => $group->id, 'date' => $sat2, 'marks' => [
            ['user_id' => $a->id, 'status' => 'late'], ['user_id' => $b->id, 'status' => 'present'], ['user_id' => $c->id, 'status' => 'excused'],
        ]])->assertOk();

        $this->actingAs($b)->getJson('/api/me/attendance')->assertOk()
            ->assertJsonPath('stats.days', 2)->assertJsonPath('stats.present', 1)->assertJsonPath('stats.late', 1)
            ->assertJsonPath('stats.attendance_rate', 100)->assertJsonPath('stats.punctuality', 50);
        $this->actingAs($c)->getJson('/api/me/attendance')->assertJsonPath('stats.attendance_rate', 0)->assertJsonPath('stats.excused', 1);

        $sum = $this->actingAs($pastor)->getJson("/api/pastor/register/summary?group_id={$group->id}")->assertOk();
        $this->assertSame('Chidi', $sum->json('students.0.name')); // lowest attendance first, for follow-up
        $this->actingAs($pastor)->get("/api/pastor/register/export?group_id={$group->id}")->assertOk()->assertSee('Bola');

        $this->actingAs($pastor)->getJson("/api/pastor/register?group_id={$other->id}")->assertForbidden();
        $this->actingAs($this->superAdmin())->getJson("/api/pastor/register?group_id={$other->id}")->assertOk();
    }

    public function test_pastor_ticks_collectibles_and_student_sees_them(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        $s = $this->student(['group_id' => $group->id]);
        $this->actingAs($pastor)->postJson('/api/pastor/collectibles', ['group_id' => $group->id, 'user_id' => $s->id, 'item' => 'id_card', 'collected' => true])->assertOk();
        $this->actingAs($pastor)->postJson('/api/pastor/collectibles', ['group_id' => $group->id, 'user_id' => $s->id, 'item' => 'jotter', 'collected' => true])->assertOk();
        $this->actingAs($pastor)->postJson('/api/pastor/collectibles', ['group_id' => $group->id, 'user_id' => $s->id, 'item' => 'jotter', 'collected' => false])->assertOk();
        $this->actingAs($pastor)->getJson("/api/pastor/collectibles?group_id={$group->id}")->assertJsonPath('totals.id_card', 1)->assertJsonPath('totals.jotter', 0);
        $res = $this->actingAs($s)->getJson('/api/me/attendance')->assertOk();
        $this->assertNotNull(collect($res->json('collectibles'))->firstWhere('item', 'id_card')['collected_at']);
        $this->assertNull(collect($res->json('collectibles'))->firstWhere('item', 'file')['collected_at']);
    }

    public function test_monthly_seed_offline_and_online_and_prophet_offering_switch(): void
    {
        $s = $this->student();
        $ref = $this->actingAs($s)->postJson('/api/me/giving', ['kind' => 'seed', 'amount' => 500000, 'method' => 'transfer'])->assertCreated()->json('reference');
        $this->actingAs($s)->post("/api/me/giving/$ref/proof", ['proof' => UploadedFile::fake()->image('receipt.jpg')], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('status', 'awaiting_confirmation');
        $gift = \App\Models\Gift::where('reference', $ref)->first();
        $admin = User::factory()->create(); $admin->assignRole('admin'); $admin->givePermissionTo('users.manage', 'dashboard.admin');
        $this->actingAs($admin)->getJson('/api/admin/giving?status=awaiting_confirmation')->assertOk()->assertJsonPath('totals.awaiting', 1);
        $this->actingAs($admin)->postJson("/api/admin/giving/{$gift->id}/confirm")->assertOk()->assertJsonPath('status', 'paid');
        $this->actingAs($s)->getJson('/api/me/giving')->assertJsonPath('total_given', 500000)->assertJsonPath('months_given.0', now()->format('Y-m'));

        // Online: Paystack confirms the payment.
        Setting::put('paystack_secret_key', 'sk_test_x');
        Http::fake(['api.paystack.co/*' => Http::response(['status' => true, 'data' => ['status' => 'success', 'amount' => 200000]])]);
        $ref2 = $this->actingAs($s)->postJson('/api/me/giving', ['kind' => 'seed', 'amount' => 200000, 'method' => 'paystack'])->json('reference');
        $this->actingAs($s)->postJson("/api/me/giving/$ref2/verify")->assertOk()->assertJsonPath('status', 'paid');

        // Prophet offering is off until an admin (not only the Super Admin) switches it on.
        $this->actingAs($s)->postJson('/api/me/giving', ['kind' => 'prophet_offering', 'amount' => 100000, 'method' => 'paystack'])->assertForbidden();
        $this->actingAs($admin)->putJson('/api/admin/giving/switches', ['prophet_offering' => true])->assertOk()->assertJsonPath('prophet_offering', true);
        $this->actingAs($s)->postJson('/api/me/giving', ['kind' => 'prophet_offering', 'amount' => 100000, 'method' => 'paystack'])->assertCreated();
        $this->actingAs($admin)->putJson('/api/admin/settings/features', ['features' => ['quizzes' => false]])->assertForbidden(); // other switches stay Super Admin only
        $this->actingAs($s)->getJson('/api/admin/giving')->assertForbidden();
        $this->actingAs($admin)->postJson('/api/admin/giving', ['user_id' => $s->id, 'kind' => 'seed', 'amount' => 300000, 'method' => 'cash'])
            ->assertCreated()->assertJsonPath('status', 'paid')->assertJsonPath('month', now()->format('Y-m'));
    }

    public function test_daily_covenant_time_poll_notifies_and_records_answers(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        $s = $this->student(['group_id' => $group->id]);
        $t = $this->student(['group_id' => $group->id]);
        $this->travelTo(\Carbon\Carbon::parse('2026-12-17 06:05')); // Thursday morning: asks about Wednesday
        $this->artisan('ruach:covenant-poll')->assertSuccessful();
        $this->artisan('ruach:covenant-poll'); // only one poll a day
        $this->assertSame(1, \App\Models\CovenantPoll::count());
        $this->assertSame(1, $s->unreadNotifications()->where('data->kind', 'covenant_poll')->count());

        $res = $this->actingAs($s)->getJson('/api/me/covenant-poll')->assertOk();
        $this->assertSame('I observed my Covenant time yesterday Wednesday', $res->json('poll.options.yes'));
        $id = $res->json('poll.id');
        $this->actingAs($s)->postJson("/api/me/covenant-poll/$id", ['observed' => true])->assertOk()->assertJsonPath('poll.my_answer', true)->assertJsonPath('record.streak', 1);
        $this->actingAs($t)->postJson("/api/me/covenant-poll/$id", ['observed' => false])->assertOk();

        $r = $this->actingAs($pastor)->getJson('/api/pastor/covenant-poll')->assertOk();
        $this->assertSame([true, false], collect($r->json('students'))->sortBy('id')->pluck('observed')->all());
        $this->actingAs($pastor)->getJson('/api/pastor/analytics')->assertOk()
            ->assertJsonPath('covenant.latest.observed', 1)->assertJsonPath('covenant.latest.not_observed', 1);
    }

    public function test_analytics_for_pastor_and_office(): void
    {
        [$pastor, $group] = $this->groupWithPastor(1);
        $s = $this->student(['group_id' => $group->id]);
        $this->actingAs($pastor)->postJson('/api/pastor/register', ['group_id' => $group->id, 'date' => '2026-12-12', 'marks' => [['user_id' => $s->id, 'status' => 'late']]]);
        \App\Models\Gift::create(['user_id' => $s->id, 'kind' => 'seed', 'month' => now()->format('Y-m'), 'amount' => 300000, 'method' => 'cash', 'reference' => 'X1', 'status' => 'paid', 'paid_at' => now()]);

        $p = $this->actingAs($pastor)->getJson('/api/pastor/analytics')->assertOk()
            ->assertJsonPath('scope.students', 1)->assertJsonPath('attendance.overall.attendance_rate', 100)->assertJsonPath('attendance.overall.late', 1)
            ->assertJsonPath('giving.seed_givers_this_month', 1);
        $this->assertArrayNotHasKey('by_month', $p->json('giving')); // pastors never see amounts
        $this->assertArrayNotHasKey('office', $p->json());

        $o = $this->actingAs($this->superAdmin())->getJson('/api/admin/analytics')->assertOk();
        $this->assertSame(300000, $o->json('giving.total_this_month'));
        $this->assertArrayHasKey('registrations', $o->json('office'));
        $this->actingAs($pastor)->getJson('/api/admin/analytics')->assertForbidden();
    }

    public function test_student_without_accountability_group_gets_null_not_empty_object(): void
    {
        $s = $this->student(['group_id' => null]);
        $res = $this->actingAs($s)->getJson('/api/me/accountability')->assertOk();
        $this->assertSame('null', $res->getContent());
    }

    private function pastorWithGroup(): array
    {
        $pastor = User::factory()->create(['status' => 'active', 'phone' => '08031234567']); $pastor->assignRole('pastor');
        $cohort = \App\Models\Cohort::create(['name' => 'Test intake', 'starts_on' => today()->subMonths(3), 'ends_on' => today()->addMonths(3), 'is_active' => false]);
        $group = StudentGroup::create(['name' => 'Group 9', 'number' => 9, 'pastor_id' => $pastor->id, 'cohort_id' => $cohort?->id, 'capacity' => 100]);
        return [$pastor, $group];
    }

    public function test_pastor_adds_offline_student_and_runs_their_portal(): void
    {
        [$pastor, $group] = $this->pastorWithGroup();
        // Without email, the pastor must manage the portal
        $this->actingAs($pastor)->postJson('/api/pastor/students', ['name' => 'Mama Ekaette', 'phone' => '08099990000'])->assertStatus(422);
        $id = $this->actingAs($pastor)->postJson('/api/pastor/students', ['name' => 'Mama Ekaette', 'phone' => '08099990000', 'managed_by_pastor' => true])
            ->assertCreated()->assertJsonPath('group.name', 'Group 9')->json('id');
        $s = User::find($id);
        $this->assertNull($s->email);
        $this->assertTrue($s->hasRole('student'));
        $this->assertNotNull($s->matric_no);
        $this->assertNotNull($s->accountability_group_id);

        // Paper insight: a photo of the page for yesterday
        $this->actingAs($pastor)->post("/api/pastor/students/$id/insights", ['date' => today()->subDay()->toDateString(), 'photo' => UploadedFile::fake()->image('page.jpg')], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('source', 'paper')->assertJsonPath('has_photo', true);
        $insight = \App\Models\DailyInsight::where('user_id', $id)->first();
        $this->actingAs($pastor)->get("/api/insights/{$insight->id}/photo")->assertOk();
        // another pastor cannot see it
        $other = User::factory()->create(); $other->assignRole('pastor');
        $this->actingAs($other)->get("/api/insights/{$insight->id}/photo")->assertNotFound();
        $this->actingAs($other)->postJson("/api/pastor/students/$id/withdraw", ['reason' => 'x'])->assertForbidden();

        // Covenant time and a paper quiz score
        $poll = \App\Models\CovenantPoll::create(['date' => today()->toDateString(), 'about_date' => today()->subDay()->toDateString(), 'question' => 'Did you?']);
        $this->actingAs($pastor)->postJson("/api/pastor/students/$id/covenant", ['date' => today()->subDay()->toDateString(), 'observed' => true])->assertOk();
        $this->assertTrue((bool) \App\Models\CovenantPollResponse::where('user_id', $id)->value('observed'));
        $quiz = \App\Models\Quiz::create(['title' => 'Week 1', 'audience' => 'students', 'is_published' => true, 'student_group_id' => $group->id]);
        $this->actingAs($pastor)->postJson("/api/pastor/students/$id/quiz-score", ['quiz_id' => $quiz->id, 'score' => 8, 'total' => 10])->assertOk();

        $e = $this->actingAs($pastor)->getJson("/api/pastor/students/$id/engagement")->assertOk()->json();
        $this->assertSame(80, $e['components']['quizzes']['rate']);
        $this->assertSame(1, $e['components']['insight']['done']);
        $this->assertSame(1, $e['rank_in_group']);
    }

    public function test_student_daily_insight_counts_once_a_day_with_minimum_words(): void
    {
        $s = $this->student();
        $this->actingAs($s)->postJson('/api/me/insights', ['body' => 'Too short.'])->assertStatus(422);
        $text = str_repeat('Today I understood that the Spirit leads those who wait. ', 6);
        $this->actingAs($s)->postJson('/api/me/insights', ['body' => $text])->assertCreated()->assertJsonPath('source', 'online');
        $this->actingAs($s)->postJson('/api/me/insights', ['body' => $text.' More.'])->assertCreated(); // editing today's
        $this->assertSame(1, \App\Models\DailyInsight::where('user_id', $s->id)->count());
        $this->actingAs($s)->postJson('/api/me/insights', ['body' => $text, 'date' => today()->subDays(3)->toDateString()])->assertStatus(422);
        $r = $this->actingAs($s)->getJson('/api/me/insights')->assertOk();
        $this->assertTrue($r->json('done_today'));
        $this->assertSame(1, $r->json('streak'));
        $this->actingAs($s)->getJson('/api/me/engagement')->assertOk()->assertJsonPath('components.insight.rate', 100);
    }

    public function test_withdraw_restore_and_absence_alert(): void
    {
        [$pastor, $group] = $this->pastorWithGroup();
        $s = $this->student(['group_id' => $group->id, 'pastor_id' => $pastor->id, 'cohort_id' => $group->cohort_id, 'created_at' => now()->subMonths(2)]);
        $other = $this->student(['group_id' => $group->id, 'pastor_id' => $pastor->id, 'cohort_id' => $group->cohort_id, 'created_at' => now()->subMonths(2)]);
        foreach ([1, 2, 3, 4] as $w) {
            \App\Models\AttendanceMark::create(['user_id' => $other->id, 'student_group_id' => $group->id, 'date' => today()->subWeeks($w)->toDateString(), 'status' => 'present']);
        }
        $alerts = $this->actingAs($pastor)->getJson('/api/pastor/alerts')->assertOk()->json('students');
        $this->assertSame([$s->id], array_column($alerts, 'id'));
        $this->assertSame(4, $alerts[0]['missed_in_a_row']);
        $this->assertSame(1, app(\App\Services\StudentService::class)->sendAbsenceAlerts());
        $this->assertSame(0, app(\App\Services\StudentService::class)->sendAbsenceAlerts()); // not twice
        $this->assertSame(1, $pastor->notifications()->count());

        $this->actingAs($pastor)->postJson("/api/pastor/students/{$s->id}/withdraw", ['reason' => 'Stopped coming'])->assertOk();
        $s->refresh();
        $this->assertNull($s->group_id);
        $this->assertNotNull($s->withdrawn_at);
        $this->assertSame(0, $this->actingAs($pastor)->getJson('/api/pastor/students')->json('total') - 1); // only $other listed
        $this->assertSame(1, $this->actingAs($pastor)->getJson('/api/pastor/students?withdrawn=1')->json('total'));
        $this->actingAs($pastor)->postJson("/api/pastor/students/{$s->id}/restore")->assertOk();
        $this->assertSame($group->id, $s->fresh()->group_id);
    }

    public function test_camp_attendance_and_office_certification_list(): void
    {
        [$pastor, $group] = $this->pastorWithGroup();
        $a = $this->student(['group_id' => $group->id, 'cohort_id' => $group->cohort_id]);
        $b = $this->student(['group_id' => $group->id, 'cohort_id' => $group->cohort_id]);
        $camp = \App\Models\Camp::orderBy('position')->first();
        // Alpha: Thursday–Saturday, morning and evening = 6 sessions. A attends 5 (one late), B only the first morning.
        foreach ([1, 2, 3] as $d) foreach (['morning', 'evening'] as $sess) {
            $st = $d === 3 && $sess === 'evening' ? 'absent' : ($d === 2 && $sess === 'morning' ? 'late' : 'present');
            $this->actingAs($pastor)->postJson("/api/pastor/camps/{$camp->id}/attendance", ['user_id' => $a->id, 'day' => $d, 'session' => $sess, 'status' => $st])->assertOk();
        }
        $this->actingAs($pastor)->postJson("/api/pastor/camps/{$camp->id}/attendance", ['user_id' => $b->id, 'day' => 1, 'session' => 'morning', 'status' => 'present'])->assertOk();
        $this->actingAs($pastor)->postJson("/api/pastor/camps/{$camp->id}/attendance", ['user_id' => $a->id, 'day' => 4, 'session' => 'morning', 'status' => 'present'])->assertStatus(422);
        foreach ([1, 2, 3] as $d) foreach (['morning', 'evening'] as $sess) {
            $this->actingAs($pastor)->postJson("/api/pastor/camps/{$camp->id}/attendance/rest", ['group_id' => $group->id, 'day' => $d, 'session' => $sess])->assertOk();
        }
        $sheet = $this->actingAs($pastor)->getJson("/api/pastor/camps?camp_id={$camp->id}&group_id={$group->id}&day=2&session=morning")->assertOk()->assertJsonCount(2, 'students')->json();
        $this->assertSame(['Thursday', 'Friday', 'Saturday'], array_column(collect($sheet['camps'])->firstWhere('id', $camp->id)['schedule'], 'name'));
        $this->assertSame('late', collect($sheet['students'])->firstWhere('id', $a->id)['status']);

        $list = $this->actingAs($this->superAdmin())->getJson("/api/admin/engagement?cohort_id={$group->cohort_id}")->assertOk()->json();
        $rows = collect($list['students'])->keyBy('user_id');
        $this->assertSame(83, $rows[$a->id]['components']['camps']['rate']); // 5 of 6
        $this->assertSame(17, $rows[$b->id]['components']['camps']['rate']); // 1 of 6
        $this->assertSame(1, $rows[$a->id]['rank']);
        $this->actingAs($this->superAdmin())->get("/api/admin/engagement?cohort_id={$group->cohort_id}&format=csv")->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
    }

    public function test_super_admin_adds_pastor_directly_and_student_by_hand(): void
    {
        $this->actingAs($this->superAdmin())->postJson('/api/admin/users', ['name' => 'Pst. Udo', 'email' => 'udo@example.org', 'password' => 'Secret-123', 'roles' => ['pastor']])->assertCreated();
        $this->actingAs($this->superAdmin())->postJson('/api/admin/students', ['name' => 'Bassey Etim', 'phone' => '08012345678', 'email' => 'bassey@example.org'])
            ->assertCreated()->assertJsonPath('roles.0.name', 'student');
    }

    public function test_camp_reply_needs_a_reason_and_absence_reasons_are_chased(): void
    {
        [$pastor, $group] = $this->pastorWithGroup();
        $s = $this->student(['group_id' => $group->id, 'cohort_id' => $group->cohort_id]);
        $t = $this->student(['group_id' => $group->id, 'cohort_id' => $group->cohort_id]);
        $kratos = \App\Models\Camp::where('slug', 'kratos')->first();
        $this->actingAs($this->superAdmin())->postJson("/api/admin/camps/{$kratos->id}/date", ['cohort_id' => $group->cohort_id, 'starts_on' => today()->next(\Carbon\Carbon::FRIDAY)->addWeek()->toDateString()])
            ->assertOk()->assertJsonCount(2, 'schedule');

        $mine = $this->actingAs($s)->getJson('/api/me/camps')->assertOk()->json();
        $this->assertSame($kratos->id, $mine['next_id']);
        $this->actingAs($s)->postJson("/api/me/camps/{$kratos->id}/response", ['coming' => false])->assertStatus(422);
        $this->actingAs($s)->postJson("/api/me/camps/{$kratos->id}/response", ['coming' => false, 'reason' => 'My mother is having surgery that weekend in Lagos.'])->assertOk();
        $this->actingAs($t)->postJson("/api/me/camps/{$kratos->id}/response", ['coming' => true])->assertOk();
        $this->actingAs($pastor)->getJson("/api/pastor/camps?camp_id={$kratos->id}&group_id={$group->id}")->assertOk()
            ->assertJsonPath('replies.coming', 1)->assertJsonPath('replies.not_coming', 1);

        // S said why they are not coming: the absence takes that reason, no notification.
        $this->actingAs($pastor)->postJson("/api/pastor/camps/{$kratos->id}/attendance", ['user_id' => $s->id, 'day' => 1, 'session' => 'morning', 'status' => 'absent'])
            ->assertOk()->assertJsonPath('reason', 'My mother is having surgery that weekend in Lagos.');
        $this->assertSame(0, $s->notifications()->count());
        // T was absent with no reason: notified at once, reminded after 2 days, at most 3 times.
        $this->actingAs($pastor)->postJson("/api/pastor/camps/{$kratos->id}/attendance", ['user_id' => $t->id, 'day' => 1, 'session' => 'evening', 'status' => 'absent'])->assertOk();
        $this->assertSame(1, $t->notifications()->count());
        $this->assertSame('reason_request', $t->notifications()->first()->data['kind']);
        $reasons = app(\App\Services\ReasonService::class);
        $this->assertSame(0, $reasons->sendCampReminders());
        $this->travel(3)->days();
        $this->assertSame(1, $reasons->sendCampReminders());
        $this->assertSame(2, $t->notifications()->count());

        $missing = $this->actingAs($t)->getJson('/api/me/reasons')->assertOk()->json('missing');
        $this->assertCount(1, $missing);
        $this->assertStringContainsString('Friday', $missing[0]['label']);
        $this->actingAs($t)->postJson('/api/me/reasons', ['type' => 'camp', 'id' => $missing[0]['id'], 'reason' => 'ok'])->assertStatus(422);
        $this->actingAs($t)->postJson('/api/me/reasons', ['type' => 'camp', 'id' => $missing[0]['id'], 'reason' => 'I had a fever and stayed in my room.'])->assertOk();
        $this->assertCount(0, $this->actingAs($t)->getJson('/api/me/reasons')->json('missing'));
        $this->travel(3)->days();
        $this->assertSame(0, $reasons->sendCampReminders());
        // Another student cannot answer for T.
        $this->actingAs($s)->postJson('/api/me/reasons', ['type' => 'camp', 'id' => $missing[0]['id'], 'reason' => 'Trying to answer for someone.'])->assertNotFound();
    }

    public function test_lateness_reason_can_be_requested_by_pastor(): void
    {
        [$pastor, $group] = $this->pastorWithGroup();
        $s = $this->student(['group_id' => $group->id, 'cohort_id' => $group->cohort_id]);
        $mark = \App\Models\AttendanceMark::create(['user_id' => $s->id, 'student_group_id' => $group->id, 'date' => today()->subDays(2)->toDateString(), 'status' => 'late', 'arrived_at' => '07:40']);
        $this->assertSame(1, $this->actingAs($pastor)->getJson("/api/pastor/reasons?missing=1")->assertOk()->json('missing'));
        $this->actingAs($pastor)->postJson('/api/pastor/reasons/request', ['type' => 'class', 'id' => $mark->id])->assertOk()->assertJsonPath('sent', 1);
        $this->actingAs($pastor)->postJson('/api/pastor/reasons/request', ['all' => true])->assertOk()->assertJsonPath('sent', 0); // asked already today
        $this->assertSame(1, $s->notifications()->count());
        $other = User::factory()->create(); $other->assignRole('pastor');
        $this->actingAs($other)->postJson('/api/pastor/reasons/request', ['type' => 'class', 'id' => $mark->id])->assertForbidden();

        $this->actingAs($s)->postJson('/api/me/reasons', ['type' => 'class', 'id' => $mark->id, 'reason' => 'The bus broke down at Itam junction.'])->assertOk();
        $this->assertSame('The bus broke down at Itam junction.', $mark->fresh()->reason);
        $this->assertSame(0, $this->actingAs($pastor)->getJson("/api/pastor/reasons?missing=1")->json('missing'));
        $this->actingAs($pastor)->getJson("/api/pastor/students/{$s->id}")->assertOk()->assertJsonPath('marks.0.reason', 'The bus broke down at Itam junction.');
    }

    public function test_referral_link_sponsor_payment_and_leaderboard(): void
    {
        [$pastor, $group] = $this->pastorWithGroup();
        $referrer = $this->student(['name' => 'Ada Obi', 'group_id' => $group->id, 'cohort_id' => $group->cohort_id]);
        $me = $this->actingAs($referrer)->getJson('/api/me/referrals')->assertOk()->json();
        $this->assertStringStartsWith('ADA', $me['code']);
        $this->assertSame('/register?ref='.$me['code'], $me['path']);
        $this->getJson("/api/referrals/{$me['code']}")->assertOk()->assertJsonPath('name', 'Ada Obi');

        // Without a referral link you cannot ask a referrer to pay.
        $this->postJson('/api/registrations', $this->applicant(['email' => 'x@example.com', 'payment_method' => 'sponsor']))->assertStatus(422);
        // Two people register with Ada's link; one asks Ada to pay.
        $ref1 = $this->postJson('/api/registrations', $this->applicant(['email' => 'b@example.com', 'first_name' => 'Bisi', 'ref' => strtolower($me['code']), 'payment_method' => 'sponsor']))
            ->assertCreated()->assertJsonPath('sponsor_requested', true)->assertJsonPath('referrer', 'Ada Obi')->json('reference');
        $this->postJson('/api/registrations', $this->applicant(['email' => 'c@example.com', 'first_name' => 'Chika', 'ref' => $me['code'], 'payment_method' => 'transfer']))->assertCreated();
        $this->assertSame(2, $referrer->notifications()->where('data->kind', 'referral')->count());

        $me = $this->actingAs($referrer)->getJson('/api/me/referrals')->assertOk()->json();
        $this->assertSame(2, $me['referred']);
        $this->assertSame(0, $me['confirmed']);
        $bisi = collect($me['items'])->firstWhere('email', 'b@example.com');
        $this->assertTrue($bisi['sponsor_requested']);

        // Someone else cannot pay "as referrer"; Ada pays by transfer and the office confirms.
        $other = $this->student();
        $this->actingAs($other)->postJson("/api/me/referrals/{$bisi['id']}/pay", ['method' => 'transfer'])->assertForbidden();
        $pay = $this->actingAs($referrer)->postJson("/api/me/referrals/{$bisi['id']}/pay", ['method' => 'transfer'])->assertOk()->json();
        $this->assertSame($ref1, $pay['reference']);
        $this->post("/api/registrations/$ref1/proof", ['proof' => UploadedFile::fake()->image('r.jpg')], ['Accept' => 'application/json'])->assertOk();
        $this->actingAs($this->superAdmin())->postJson("/api/admin/registrations/{$bisi['id']}/confirm")->assertOk();

        $student = User::where('email', 'b@example.com')->first();
        $this->assertSame($referrer->id, $student->referred_by_id);
        $me = $this->actingAs($referrer)->getJson('/api/me/referrals')->json();
        $this->assertSame(1, $me['confirmed']);
        $this->assertSame(1, $me['sponsored']);
        $this->assertSame(1, $me['rank']);
        $this->actingAs($referrer)->postJson("/api/me/referrals/{$bisi['id']}/pay", ['method' => 'paystack'])->assertStatus(422); // already paid

        $office = $this->actingAs($this->superAdmin())->getJson('/api/admin/referrals')->assertOk()->json();
        $this->assertSame(['referred' => 2, 'confirmed' => 1, 'sponsored' => 1, 'referrers' => 1], $office['totals']);
        $this->assertSame('Ada Obi', $office['leaderboard'][0]['name']);
        $this->actingAs($this->superAdmin())->get('/api/admin/referrals?format=csv')->assertOk()->assertSee('Ada Obi');
        $student->update(['group_id' => $group->id]);
        $this->actingAs($pastor)->getJson('/api/pastor/referrals')->assertOk()->assertJsonPath('students.0.referrer', 'Ada Obi')->assertJsonPath('students.0.sponsor', 'Ada Obi');
    }
}
