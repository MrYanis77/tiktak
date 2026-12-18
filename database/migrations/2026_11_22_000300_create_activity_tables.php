<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Interactions : j'aime, sauvegardes, vues, réponses aux quiz, commentaires, abonnements. */
    public function up(): void
    {
        // « J’aime » (pivot utilisateur ↔ contenu).
        Schema::create('content_likes', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('content_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->primary(['user_id', 'content_id']);
        });

        // Contenus sauvegardés (pivot utilisateur ↔ contenu).

        Schema::create('content_saves', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('content_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->primary(['user_id', 'content_id']);
        });

        /** Historique et temps d'écran (compte ou profil enfant). */
        // Historique de visionnage (adulte, ado ou enfant).
        Schema::create('content_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('child_profile_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('content_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('watched_seconds')->default(0);
            $table->boolean('completed')->default(false);
            $table->date('viewed_on')->index();
            $table->timestamps();
            $table->unique(['user_id', 'content_id', 'viewed_on']);
            $table->unique(['child_profile_id', 'content_id', 'viewed_on']);
        });

        // Réponses à un quiz et points gagnés (une tentative par personne).

        Schema::create('quiz_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quiz_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('child_profile_id')->nullable()->constrained()->cascadeOnDelete();
            $table->json('answers');
            $table->unsignedTinyInteger('score');
            $table->unsignedTinyInteger('total');
            $table->unsignedSmallInteger('points_awarded')->default(0);
            $table->timestamps();
            $table->unique(['quiz_id', 'user_id']);
            $table->unique(['quiz_id', 'child_profile_id']);
        });

        // Commentaires et réponses sous un contenu.

        Schema::create('comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('content_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('comments')->cascadeOnDelete();
            $table->text('body');
            $table->boolean('is_hidden')->default(false)->index();
            $table->timestamps();
        });

        // Abonnements entre utilisateurs.

        Schema::create('follows', function (Blueprint $table) {
            $table->foreignId('follower_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('followed_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->primary(['follower_id', 'followed_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('follows');
        Schema::dropIfExists('comments');
        Schema::dropIfExists('quiz_attempts');
        Schema::dropIfExists('content_views');
        Schema::dropIfExists('content_saves');
        Schema::dropIfExists('content_likes');
    }
};
