<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Camps are marked morning and evening on each camp day (Alpha: Thursday–Saturday, Kratos: Friday–Saturday).
 * Students say whether they are coming (with a reason when not), and give reasons for lateness and camp absence.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('camps', function (Blueprint $t) {
            $t->unsignedTinyInteger('days')->default(2);
            $t->string('first_day', 10)->default('friday'); // weekday the camp starts on
        });
        DB::table('camps')->where('slug', 'alpha')->update(['days' => 3, 'first_day' => 'thursday']);
        DB::table('camps')->where('slug', 'kratos')->update(['days' => 2, 'first_day' => 'friday']);

        // When each camp holds for each intake (its first day).
        Schema::create('camp_dates', function (Blueprint $t) {
            $t->id();
            $t->foreignId('cohort_id')->constrained()->cascadeOnDelete();
            $t->foreignId('camp_id')->constrained()->cascadeOnDelete();
            $t->date('starts_on');
            $t->timestamps();
            $t->unique(['cohort_id', 'camp_id']);
        });

        Schema::create('camp_marks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('camp_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('day');      // 1, 2, 3
            $t->string('session', 8);            // morning | evening
            $t->string('status', 8);             // present | late | absent
            $t->text('reason')->nullable();      // the student's reason for lateness or absence
            $t->timestamp('reason_at')->nullable();
            $t->timestamp('reminded_at')->nullable();
            $t->unsignedTinyInteger('reminders')->default(0);
            $t->foreignId('marked_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['camp_id', 'user_id', 'day', 'session']);
        });

        Schema::create('camp_responses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('camp_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('coming');
            $t->text('reason')->nullable();
            $t->timestamps();
            $t->unique(['camp_id', 'user_id']);
        });

        Schema::table('attendance_marks', function (Blueprint $t) {
            $t->text('reason')->nullable();
            $t->timestamp('reason_at')->nullable();
            $t->timestamp('reason_requested_at')->nullable();
        });

        // Earlier whole-camp marks become marks for every session of that camp.
        if (Schema::hasTable('camp_attendances')) {
            $days = DB::table('camps')->pluck('days', 'id');
            foreach (DB::table('camp_attendances')->get() as $a) {
                for ($d = 1; $d <= ($days[$a->camp_id] ?? 2); $d++) {
                    foreach (['morning', 'evening'] as $s) {
                        DB::table('camp_marks')->insertOrIgnore(['camp_id' => $a->camp_id, 'user_id' => $a->user_id, 'day' => $d, 'session' => $s,
                            'status' => $a->attended ? 'present' : 'absent', 'reminded_at' => now(), 'marked_by' => $a->marked_by,
                            'created_at' => $a->created_at, 'updated_at' => $a->updated_at]);
                    }
                }
            }
            Schema::drop('camp_attendances');
        }
    }

    public function down(): void
    {
        Schema::table('attendance_marks', fn (Blueprint $t) => $t->dropColumn(['reason', 'reason_at', 'reason_requested_at']));
        Schema::dropIfExists('camp_responses');
        Schema::dropIfExists('camp_marks');
        Schema::dropIfExists('camp_dates');
        Schema::table('camps', fn (Blueprint $t) => $t->dropColumn(['days', 'first_day']));
        Schema::create('camp_attendances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('camp_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('attended')->default(true);
            $t->foreignId('marked_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['camp_id', 'user_id']);
        });
    }
};
