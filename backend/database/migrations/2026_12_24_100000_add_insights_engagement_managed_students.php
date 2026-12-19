<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Daily insight: what a student understood from that day's devotional, in their own words.
        // Offline students write it on paper; their group pastor types it in or uploads a photo of the page.
        Schema::create('daily_insights', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->date('date');
            $t->foreignId('devotional_id')->nullable()->constrained()->nullOnDelete();
            $t->text('body')->nullable();
            $t->string('photo_path')->nullable();
            $t->string('source', 10)->default('online'); // online | paper
            $t->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['user_id', 'date']);
            $t->index('date');
        });

        Schema::create('camp_attendances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('camp_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('attended')->default(true);
            $t->foreignId('marked_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['camp_id', 'user_id']);
        });

        Schema::table('users', function (Blueprint $t) {
            // Offline students (no smartphone): their portal is run by their group pastor or assistant.
            $t->boolean('managed_by_pastor')->default(false);
            $t->timestamp('withdrawn_at')->nullable();
            $t->string('withdrawn_reason', 255)->nullable();
            $t->foreignId('withdrawn_from_group_id')->nullable()->constrained('student_groups')->nullOnDelete();
            $t->timestamp('absence_alerted_at')->nullable();
        });
        // Offline students may have no email address.
        Schema::table('users', function (Blueprint $t) {
            $t->string('email')->nullable()->change();
        });

        Schema::table('quiz_attempts', function (Blueprint $t) {
            $t->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete(); // a paper quiz score entered by the pastor
        });
        Schema::table('covenant_poll_responses', function (Blueprint $t) {
            $t->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('covenant_poll_responses', fn (Blueprint $t) => $t->dropConstrainedForeignId('recorded_by'));
        Schema::table('quiz_attempts', fn (Blueprint $t) => $t->dropConstrainedForeignId('recorded_by'));
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('withdrawn_from_group_id');
            $t->dropColumn(['managed_by_pastor', 'withdrawn_at', 'withdrawn_reason', 'absence_alerted_at']);
        });
        Schema::dropIfExists('camp_attendances');
        Schema::dropIfExists('daily_insights');
    }
};
