<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('whatsapp', 30)->nullable(); // defaults to phone when empty
        });
        Schema::table('registrations', function (Blueprint $t) {
            $t->string('whatsapp', 30)->nullable();
        });

        // Ruach messages: announcements, prayer intentions, flyers and form links.
        // Sent by a group pastor to their group, or by the office to everyone / an intake / a group.
        Schema::create('messages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $t->string('kind', 20);                 // announcement | prayer | flyer | form
            $t->string('audience', 20);             // all | cohort | group
            $t->unsignedBigInteger('audience_id')->nullable();
            $t->string('title', 160);
            $t->text('body')->nullable();
            $t->string('link_url', 500)->nullable(); // e.g. camp feedback Google Form
            $t->string('flyer_path')->nullable();
            $t->date('prayer_date')->nullable();
            $t->foreignId('camp_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamp('scheduled_for')->nullable(); // send later (e.g. a week of camp prayer intentions)
            $t->string('status', 20)->default('draft'); // scheduled | sending | sent
            $t->json('channels');                   // ['inapp','email','sms','whatsapp']
            $t->unsignedInteger('recipients_count')->default(0);
            $t->json('delivery')->nullable();       // counts per channel: sent / failed / skipped
            $t->timestamp('sent_at')->nullable();
            $t->timestamps();
        });
        Schema::create('message_recipients', function (Blueprint $t) {
            $t->id();
            $t->foreignId('message_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamp('read_at')->nullable();
            $t->json('status')->nullable();         // per-channel result
            $t->unique(['message_id', 'user_id']);
        });

        // Audio uploaded by a group pastor for their group (null = every student).
        Schema::table('audio_messages', function (Blueprint $t) {
            $t->foreignId('student_group_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
        });

        // Quizzes: for every student (individual), or for accountability groups (one answer per accountability group).
        Schema::create('quizzes', function (Blueprint $t) {
            $t->id();
            $t->string('title', 160);
            $t->text('description')->nullable();
            $t->string('audience', 20);             // students | accountability
            $t->foreignId('student_group_id')->nullable()->constrained()->nullOnDelete(); // null = all groups
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('opens_at')->nullable();
            $t->timestamp('closes_at')->nullable();
            $t->boolean('is_published')->default(false);
            $t->boolean('show_answers')->default(true);
            $t->timestamps();
        });
        Schema::create('quiz_questions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('quiz_id')->constrained()->cascadeOnDelete();
            $t->text('question');
            $t->json('options');
            $t->unsignedTinyInteger('answer');      // index into options
            $t->unsignedSmallInteger('position')->default(0);
        });
        Schema::create('quiz_attempts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('quiz_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();            // who submitted
            $t->foreignId('accountability_group_id')->nullable()->constrained()->nullOnDelete();
            $t->json('answers');
            $t->unsignedSmallInteger('score');
            $t->unsignedSmallInteger('total');
            $t->timestamps();
        });

        // Birthday celebration posts show the celebrants.
        Schema::table('community_posts', function (Blueprint $t) {
            $t->json('celebrants')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('community_posts', fn (Blueprint $t) => $t->dropColumn('celebrants'));
        Schema::dropIfExists('quiz_attempts');
        Schema::dropIfExists('quiz_questions');
        Schema::dropIfExists('quizzes');
        Schema::table('audio_messages', function (Blueprint $t) {
            $t->dropConstrainedForeignId('student_group_id');
            $t->dropConstrainedForeignId('uploaded_by');
        });
        Schema::dropIfExists('message_recipients');
        Schema::dropIfExists('messages');
        Schema::table('registrations', fn (Blueprint $t) => $t->dropColumn('whatsapp'));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('whatsapp'));
    }
};
