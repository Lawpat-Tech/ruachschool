<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The group pastor's register: one mark per student per meeting day.
        Schema::create('attendance_marks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('student_group_id')->nullable()->constrained()->nullOnDelete();
            $t->date('date');
            $t->string('status', 10);           // present | late | absent | excused
            $t->time('arrived_at')->nullable();  // optional; decides present vs late against the cutoff
            $t->string('source', 10)->default('register'); // register | online (joined the live class)
            $t->string('note', 255)->nullable();
            $t->foreignId('marked_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['user_id', 'date']);
            $t->index(['student_group_id', 'date']);
        });

        // Items students collect: ID card, file, jotter (list set in Settings).
        Schema::create('collectibles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('item', 40);
            $t->timestamp('collected_at');
            $t->foreignId('given_by')->nullable()->constrained('users')->nullOnDelete();
            $t->unique(['user_id', 'item']);
        });

        // Giving: monthly seed and Prophet offering; online (Paystack) or offline (proof of transfer).
        Schema::create('gifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 20);              // seed | prophet_offering
            $t->string('month', 7)->nullable();  // YYYY-MM for a monthly seed
            $t->unsignedBigInteger('amount');    // kobo
            $t->string('currency', 3)->default('NGN');
            $t->string('method', 10);            // paystack | transfer | cash
            $t->string('reference')->unique();
            $t->string('status', 24)->default('pending'); // pending | awaiting_confirmation | paid | rejected
            $t->string('proof_path')->nullable();
            $t->string('note', 255)->nullable();
            $t->foreignId('confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('paid_at')->nullable();
            $t->timestamps();
            $t->index(['kind', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gifts');
        Schema::dropIfExists('collectibles');
        Schema::dropIfExists('attendance_marks');
    }
};
