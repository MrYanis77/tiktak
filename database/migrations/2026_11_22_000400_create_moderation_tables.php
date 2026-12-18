<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Messagerie, signalements, paramètres de l'application et journal d'activité du back-office. */
    public function up(): void
    {
        // Conversations privées.
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->timestamp('last_message_at')->nullable()->index();
            $table->timestamps();
        });

        // Participants d’une conversation.

        Schema::create('conversation_user', function (Blueprint $table) {
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('last_read_at')->nullable();
            $table->primary(['conversation_id', 'user_id']);
        });

        // Messages privés (masquables par la modération).

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->boolean('is_hidden')->default(false);
            $table->timestamps();
            $table->index(['conversation_id', 'id']);
        });

        /** Signalement d'un contenu, d'un commentaire, d'un message ou d'un compte. */
        // Signalements polymorphes : contenu, commentaire, message ou compte.
        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->morphs('reportable');
            $table->foreignId('reporter_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('child_profile_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 20)->default('report');   // report | playback
            $table->string('reason', 40);
            $table->text('details')->nullable();
            $table->string('status', 20)->default('new')->index(); // new | in_progress | resolved | dismissed
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('resolution_note')->nullable();
            $table->timestamp('handled_at')->nullable();
            $table->timestamps();
        });

        // Paramètres globaux modifiables depuis le back-office.

        Schema::create('app_settings', function (Blueprint $table) {
            $table->string('key', 60)->primary();
            $table->json('value')->nullable();
            $table->timestamps();
        });

        // Journal d’activité des administrateurs et des utilisateurs.

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 60)->index();
            $table->nullableMorphs('subject');
            $table->json('properties')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
        Schema::dropIfExists('app_settings');
        Schema::dropIfExists('reports');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversation_user');
        Schema::dropIfExists('conversations');
    }
};
