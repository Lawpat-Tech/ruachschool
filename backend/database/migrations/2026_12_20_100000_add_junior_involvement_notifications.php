<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Groups are numbered 1–15 per intake; a group pastor plus (usually) two assistants.
        Schema::table('student_groups', function (Blueprint $t) {
            $t->unsignedTinyInteger('number')->nullable();
            $t->unsignedSmallInteger('capacity')->default(100);
        });
        Schema::create('group_assistants', function (Blueprint $t) {
            $t->foreignId('student_group_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->primary(['student_group_id', 'user_id']);
        });

        // Ruach Seraph (music), Ruach Volunteer and baptism requests from students.
        Schema::create('involvement_requests', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('type', 20); // seraph | volunteer | baptism
            $t->json('details')->nullable();
            $t->string('status', 20)->default('pending'); // pending | accepted | declined | completed
            $t->text('admin_note')->nullable();
            $t->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['user_id', 'type']);
        });

        // Profile photos (up to 4) besides the profile picture (users.avatar_path).
        Schema::create('user_photos', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('path');
            $t->string('caption', 160)->nullable();
            $t->timestamps();
        });

        // Ruach Junior: children aged 9–20, registered by a parent or guardian.
        Schema::table('registrations', function (Blueprint $t) {
            $t->string('programme', 10)->default('adult'); // adult | junior
            $t->json('junior')->nullable();               // child + guardian details for junior registrations
        });
        Schema::create('junior_students', function (Blueprint $t) {
            $t->id();
            $t->foreignId('registration_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('cohort_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('guardian_user_id')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignId('minister_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('first_name'); $t->string('last_name');
            $t->date('date_of_birth');
            $t->string('gender', 10)->nullable();
            $t->string('age_group', 10); // 9-12 | 13-16 | 17-20
            $t->string('school_class', 120)->nullable();
            $t->text('medical_notes')->nullable();
            $t->string('guardian_name'); $t->string('guardian_email'); $t->string('guardian_phone', 30);
            $t->string('guardian_relationship', 40)->nullable();
            $t->string('attendance_mode', 10)->default('onsite');
            $t->string('matric_no', 30)->nullable()->unique();
            $t->string('status', 20)->default('active');
            $t->timestamps();
            $t->index('guardian_email');
        });

        // Social: comment likes, mentions.
        Schema::table('community_comments', function (Blueprint $t) {
            $t->unsignedInteger('likes_count')->default(0);
            $t->json('mentions')->nullable();
        });
        Schema::table('community_posts', fn (Blueprint $t) => $t->json('mentions')->nullable());
        Schema::create('comment_likes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_comment_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['community_comment_id', 'user_id']);
        });

        // Laravel database notifications.
        Schema::create('notifications', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->string('type');
            $t->morphs('notifiable');
            $t->text('data');
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });

        // Number existing groups in creation order within each intake.
        foreach (DB::table('student_groups')->orderBy('id')->get()->groupBy('cohort_id') as $groups) {
            foreach ($groups->values() as $i => $g) DB::table('student_groups')->where('id', $g->id)->update(['number' => $i + 1]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('comment_likes');
        Schema::table('community_posts', fn (Blueprint $t) => $t->dropColumn('mentions'));
        Schema::table('community_comments', fn (Blueprint $t) => $t->dropColumn(['likes_count', 'mentions']));
        Schema::dropIfExists('junior_students');
        Schema::table('registrations', fn (Blueprint $t) => $t->dropColumn(['programme', 'junior']));
        Schema::dropIfExists('user_photos');
        Schema::dropIfExists('involvement_requests');
        Schema::dropIfExists('group_assistants');
        Schema::table('student_groups', fn (Blueprint $t) => $t->dropColumn(['number', 'capacity']));
    }
};
