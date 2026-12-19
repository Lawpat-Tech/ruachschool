<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Daily Covenant time poll: "I observed my Covenant time yesterday (Wednesday)" / "I did not".
        Schema::create('covenant_polls', function (Blueprint $t) {
            $t->id();
            $t->date('date')->unique();          // the day the poll opens
            $t->date('about_date');              // the day it asks about (yesterday)
            $t->string('question', 200);
            $t->timestamps();
        });
        Schema::create('covenant_poll_responses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('covenant_poll_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('observed');
            $t->timestamps();
            $t->unique(['covenant_poll_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('covenant_poll_responses');
        Schema::dropIfExists('covenant_polls');
    }
};
