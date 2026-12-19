<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Each group is divided into accountability groups of about 5, led by an accountability leader
        // who changes every 4 weeks.
        Schema::create('accountability_groups', function (Blueprint $t) {
            $t->id();
            $t->foreignId('student_group_id')->constrained()->cascadeOnDelete();
            $t->unsignedSmallInteger('number');
            $t->foreignId('leader_id')->nullable()->constrained('users')->nullOnDelete();
            $t->date('leader_since')->nullable();
            $t->timestamps();
            $t->unique(['student_group_id', 'number']);
        });
        Schema::create('accountability_leaders', function (Blueprint $t) { // history of who led, when
            $t->id();
            $t->foreignId('accountability_group_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->date('started_on');
            $t->date('ended_on')->nullable();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->foreignId('accountability_group_id')->nullable()->constrained()->nullOnDelete();
            $t->string('occupation', 120)->nullable();
            $t->string('church', 160)->nullable(); // church / ministry
        });

        // Bring occupation and church/ministry over from paid registrations.
        foreach (DB::table('registrations')->where('status', 'paid')->whereNotNull('user_id')->get(['user_id', 'occupation', 'church']) as $r) {
            DB::table('users')->where('id', $r->user_id)->update(['occupation' => $r->occupation, 'church' => $r->church]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('accountability_group_id');
            $t->dropColumn(['occupation', 'church']);
        });
        Schema::dropIfExists('accountability_leaders');
        Schema::dropIfExists('accountability_groups');
    }
};
