<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Thèmes, sources partenaires, contenus (vidéos YouTube, vidéos importées, articles) et quiz. */
    public function up(): void
    {
        // Thèmes (catégories) : sciences, histoire, tech…
        Schema::create('themes', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();
            $table->string('label', 60);
            $table->string('color', 9)->default('#7c5cff');
            $table->string('icon', 40)->nullable();
            $table->string('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        // Thèmes préférés de chaque utilisateur (table pivot).

        Schema::create('theme_user', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('theme_id')->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'theme_id']);
        });

        // Sources des contenus : chaînes YouTube, médias.

        Schema::create('sources', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 80)->unique();
            $table->string('name', 120);
            $table->text('description')->nullable();
            $table->string('website')->nullable();
            $table->string('youtube_channel_id', 64)->nullable()->unique();
            $table->string('logo_url')->nullable();
            $table->boolean('is_verified')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Contenus du flux : vidéos (YouTube / fichier) et articles, avec leur statut de validation.

        Schema::create('contents', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 120)->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();     // créateur (majeur ou mineur)
            $table->foreignId('source_id')->nullable()->constrained()->nullOnDelete();   // source partenaire
            $table->foreignId('theme_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 150);
            $table->text('summary')->nullable();
            $table->longText('body')->nullable();                 // texte des articles
            $table->string('format', 20)->default('video');       // video | article
            $table->string('provider', 20)->default('youtube');   // youtube | upload | none
            $table->string('youtube_id', 20)->nullable()->index();
            $table->string('video_path')->nullable();
            $table->string('thumbnail_url')->nullable();
            $table->string('author', 120)->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->string('audience', 10)->default('all');       // all | 13 | 18
            $table->string('status', 20)->default('pending')->index(); // pending | published | rejected | hidden
            $table->string('rejection_reason')->nullable();
            $table->string('origin', 20)->default('user');        // user | import | admin
            $table->json('cited_sources')->nullable();
            $table->boolean('comments_enabled')->default(true);
            $table->unsignedBigInteger('views_count')->default(0);
            $table->unsignedInteger('likes_count')->default(0);
            $table->unsignedInteger('saves_count')->default(0);
            $table->unsignedInteger('shares_count')->default(0);
            $table->unsignedInteger('comments_count')->default(0);
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('published_at')->nullable()->index();
            $table->timestamps();

            $table->index(['status', 'audience', 'theme_id']);
        });

        // Un quiz facultatif par contenu.

        Schema::create('quizzes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('content_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('title', 150)->nullable();
            $table->unsignedSmallInteger('points')->default(20);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Questions à choix multiples d’un quiz.

        Schema::create('quiz_questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quiz_id')->constrained()->cascadeOnDelete();
            $table->string('question', 255);
            $table->json('options');                     // 2 à 4 réponses
            $table->unsignedTinyInteger('correct_option');
            $table->text('explanation')->nullable();
            $table->string('source', 255)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_questions');
        Schema::dropIfExists('quizzes');
        Schema::dropIfExists('contents');
        Schema::dropIfExists('sources');
        Schema::dropIfExists('theme_user');
        Schema::dropIfExists('themes');
    }
};
