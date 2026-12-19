<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Students are divided into groups, each with a group pastor.
        Schema::create('student_groups', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->foreignId('cohort_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('pastor_id')->nullable()->constrained('users')->nullOnDelete();
            $t->text('description')->nullable();
            $t->timestamps();
        });

        Schema::table('users', function (Blueprint $t) {
            $t->foreignId('group_id')->nullable()->constrained('student_groups')->nullOnDelete();
            $t->boolean('is_returning')->default(false);
            $t->unsignedSmallInteger('first_attended_year')->nullable();
            $t->unsignedSmallInteger('graduated_year')->nullable();
            $t->text('bio')->nullable();
        });

        Schema::table('registrations', function (Blueprint $t) {
            $t->boolean('is_returning')->default(false);
            $t->unsignedSmallInteger('first_attended_year')->nullable();
        });

        // Camps are events held in a given month of the six-month programme.
        Schema::table('camps', function (Blueprint $t) {
            $t->unsignedTinyInteger('month')->nullable();
        });

        Schema::table('community_posts', function (Blueprint $t) {
            $t->string('category', 20)->default('general'); // general | testimony | walk | encouragement | meet
            $t->string('image_path')->nullable();
            $t->unsignedInteger('likes_count')->default(0);
            $t->unsignedInteger('comments_count')->default(0);
        });

        Schema::create('post_likes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_post_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['community_post_id', 'user_id']);
        });

        // Graduates are called Fellows.
        DB::table('users')->where('status', 'alumni')->update(['status' => 'fellow']);
        DB::table('communities')->where('slug', 'the-called')->update([
            'slug' => 'fellows', 'name' => 'Ruach Fellows',
            'description' => 'The community of Ruach Fellows — graduates of Ruach School. Meet and greet, share testimonies and what it means to walk with God.',
        ]);
        DB::table('camps')->where('slug', 'alpha')->update(['month' => 3]);
        DB::table('camps')->where('slug', 'kratos')->update(['month' => 5]);
    }

    public function down(): void
    {
        Schema::dropIfExists('post_likes');
        Schema::table('community_posts', fn (Blueprint $t) => $t->dropColumn(['category', 'image_path', 'likes_count', 'comments_count']));
        Schema::table('camps', fn (Blueprint $t) => $t->dropColumn('month'));
        Schema::table('registrations', fn (Blueprint $t) => $t->dropColumn(['is_returning', 'first_attended_year']));
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('group_id');
            $t->dropColumn(['is_returning', 'first_attended_year', 'graduated_year', 'bio']);
        });
        Schema::dropIfExists('student_groups');
        DB::table('users')->where('status', 'fellow')->update(['status' => 'alumni']);
    }
};
