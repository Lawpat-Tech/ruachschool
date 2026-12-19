<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Referral links: who invited whom, and who paid for a referral who could not pay. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('referral_code', 12)->nullable()->unique();
            $t->foreignId('referred_by_id')->nullable()->constrained('users')->nullOnDelete();
        });
        Schema::table('registrations', function (Blueprint $t) {
            $t->foreignId('referred_by_id')->nullable()->constrained('users')->nullOnDelete();
            $t->boolean('sponsor_requested')->default(false); // "My referrer will pay for me"
            $t->foreignId('sponsor_id')->nullable()->constrained('users')->nullOnDelete(); // who paid
        });
    }

    public function down(): void
    {
        Schema::table('registrations', function (Blueprint $t) {
            $t->dropConstrainedForeignId('referred_by_id');
            $t->dropConstrainedForeignId('sponsor_id');
            $t->dropColumn('sponsor_requested');
        });
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('referred_by_id');
            $t->dropUnique(['referral_code']);
            $t->dropColumn('referral_code');
        });
    }
};
