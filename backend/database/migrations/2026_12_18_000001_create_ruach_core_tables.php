<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cohorts', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->date('starts_on');
            $t->date('ends_on');
            $t->boolean('is_active')->default(false);
            $t->boolean('registration_open')->default(true);
            $t->timestamps();
        });

        Schema::create('camps', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->unsignedTinyInteger('position');
            $t->unsignedTinyInteger('level')->default(1); // level a student reaches when entering this camp
            $t->text('description')->nullable();
            $t->timestamps();
        });

        Schema::table('users', function (Blueprint $t) {
            $t->string('phone')->nullable();
            $t->string('country')->nullable();
            $t->string('city')->nullable();
            $t->string('gender', 10)->nullable();
            $t->date('date_of_birth')->nullable();
            $t->string('attendance_mode', 10)->default('online'); // onsite | online
            $t->string('status', 20)->default('pending');         // pending | active | suspended | alumni
            $t->string('matric_no')->nullable()->unique();
            $t->unsignedTinyInteger('level')->default(0);
            $t->foreignId('pastor_id')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignId('cohort_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('camp_id')->nullable()->constrained()->nullOnDelete();
            $t->string('avatar_path')->nullable();
            $t->timestamp('last_login_at')->nullable();
        });

        Schema::create('media', function (Blueprint $t) {
            $t->id();
            $t->string('type', 10);                // audio | video | image | document
            $t->string('disk', 20);                // r2 | local | youtube
            $t->string('path')->nullable();        // object key on disk
            $t->string('youtube_id')->nullable();
            $t->string('original_name')->nullable();
            $t->string('mime')->nullable();
            $t->unsignedBigInteger('size')->default(0);
            $t->unsignedInteger('duration_seconds')->nullable();
            $t->string('status', 20)->default('ready'); // processing | ready | failed
            $t->text('error')->nullable();
            $t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('registrations', function (Blueprint $t) {
            $t->id();
            $t->string('reference')->unique();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('cohort_id')->nullable()->constrained()->nullOnDelete();
            $t->string('first_name');
            $t->string('last_name');
            $t->string('email');
            $t->string('phone');
            $t->string('gender', 10)->nullable();
            $t->date('date_of_birth')->nullable();
            $t->string('country');
            $t->string('city')->nullable();
            $t->string('attendance_mode', 10);
            $t->string('church')->nullable();
            $t->string('occupation')->nullable();
            $t->string('how_heard')->nullable();
            $t->text('expectations')->nullable();
            $t->unsignedBigInteger('amount');       // in kobo
            $t->string('currency', 3)->default('NGN');
            $t->string('payment_method', 20);       // paystack | transfer
            $t->string('status', 30)->default('pending'); // pending | awaiting_confirmation | paid | rejected
            $t->string('paystack_reference')->nullable();
            $t->string('proof_path')->nullable();
            $t->timestamp('paid_at')->nullable();
            $t->foreignId('confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $t->text('admin_note')->nullable();
            $t->timestamps();
            $t->index(['email', 'status']);
        });

        Schema::create('class_sessions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('cohort_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('camp_id')->nullable()->constrained()->nullOnDelete();
            $t->string('title');
            $t->string('minister')->default('Fr. Patrick-Grace Henry');
            $t->date('held_on');
            $t->time('starts_at')->default('06:30');
            $t->time('ends_at')->default('12:00');
            $t->string('live_url')->nullable();
            $t->foreignId('recording_media_id')->nullable()->constrained('media')->nullOnDelete();
            $t->text('description')->nullable();
            $t->boolean('is_published')->default(true);
            $t->timestamps();
        });

        Schema::create('attendances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('mode', 10);
            $t->timestamp('joined_at');
            $t->unique(['class_session_id', 'user_id']);
        });

        Schema::create('audio_messages', function (Blueprint $t) {
            $t->id();
            $t->string('title');
            $t->string('speaker')->default('Fr. Patrick-Grace Henry');
            $t->text('description')->nullable();
            $t->foreignId('media_id')->constrained('media')->cascadeOnDelete();
            $t->foreignId('camp_id')->nullable()->constrained()->nullOnDelete();
            $t->unsignedTinyInteger('required_level')->default(0); // 0 = open to every student
            $t->timestamp('published_at')->nullable();
            $t->timestamps();
        });

        Schema::create('devotionals', function (Blueprint $t) {
            $t->id();
            $t->date('date')->unique();
            $t->string('title');
            $t->string('scripture');
            $t->longText('body');
            $t->text('prayer')->nullable();
            $t->text('confession')->nullable();
            $t->foreignId('camp_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('devotional_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('devotional_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('journal')->nullable();
            $t->timestamp('completed_at');
            $t->unique(['devotional_id', 'user_id']);
        });

        Schema::create('testimonies', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('name');
            $t->string('location')->nullable();
            $t->string('type', 10); // article | video
            $t->string('title');
            $t->longText('body')->nullable();
            $t->foreignId('media_id')->nullable()->constrained('media')->nullOnDelete();
            $t->string('status', 20)->default('pending'); // pending | approved | rejected
            $t->boolean('is_featured')->default(false);
            $t->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('student_uploads', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('media_id')->constrained('media')->cascadeOnDelete();
            $t->string('title');
            $t->text('description')->nullable();
            $t->timestamps();
        });

        Schema::create('communities', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->text('description')->nullable();
            $t->boolean('alumni_only')->default(false);
            $t->foreignId('cohort_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('community_members', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('role', 20)->default('member'); // member | moderator
            $t->timestamps();
            $t->unique(['community_id', 'user_id']);
        });

        Schema::create('community_posts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('body');
            $t->boolean('is_pinned')->default(false);
            $t->timestamps();
        });

        Schema::create('community_comments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_post_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('body');
            $t->timestamps();
        });

        Schema::create('settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->json('value')->nullable();
            $t->timestamps();
        });

        Schema::create('otp_codes', function (Blueprint $t) {
            $t->id();
            $t->string('email')->index();
            $t->string('code_hash');
            $t->string('purpose', 20)->default('login');
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->timestamp('expires_at');
            $t->timestamp('consumed_at')->nullable();
            $t->timestamps();
        });

        Schema::create('site_updates', function (Blueprint $t) {
            $t->id();
            $t->uuid('upload_id')->unique();
            $t->string('label');
            $t->string('original_name');
            $t->unsignedBigInteger('size');
            $t->unsignedInteger('total_chunks');
            $t->unsignedInteger('received_chunks')->default(0);
            $t->string('zip_path')->nullable();
            $t->string('backup_path')->nullable();
            $t->string('status', 20)->default('uploading'); // uploading | uploaded | applying | applied | failed | rolled_back
            $t->json('changed_files')->nullable();
            $t->longText('log')->nullable();
            $t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('applied_at')->nullable();
            $t->timestamp('rolled_back_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach ([
            'site_updates', 'otp_codes', 'settings', 'community_comments', 'community_posts',
            'community_members', 'communities', 'student_uploads', 'testimonies',
            'devotional_entries', 'devotionals', 'audio_messages', 'attendances',
            'class_sessions', 'registrations', 'media',
        ] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('pastor_id');
            $t->dropConstrainedForeignId('cohort_id');
            $t->dropConstrainedForeignId('camp_id');
            $t->dropColumn(['phone', 'country', 'city', 'gender', 'date_of_birth', 'attendance_mode',
                'status', 'matric_no', 'level', 'avatar_path', 'last_login_at']);
        });
        Schema::dropIfExists('camps');
        Schema::dropIfExists('cohorts');
    }
};
