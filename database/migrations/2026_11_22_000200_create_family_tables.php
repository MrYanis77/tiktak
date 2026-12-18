<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Profils enfants (sans compte) rattachés à un majeur et accords parentaux des 13–14 ans. */
    public function up(): void
    {
        // Profils enfants rattachés à un compte adulte (limite de temps, code de sortie).
        Schema::create('child_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 40);
            $table->unsignedTinyInteger('age');
            $table->string('exit_code')->nullable();       // haché (bcrypt)
            $table->unsignedSmallInteger('daily_limit_min')->default(45);
            $table->unsignedInteger('points')->default(0);
            $table->unsignedTinyInteger('failed_code_attempts')->default(0);
            $table->timestamp('code_locked_until')->nullable();
            $table->timestamps();
        });

        // Thèmes autorisés pour chaque enfant.

        Schema::create('child_profile_theme', function (Blueprint $table) {
            $table->foreignId('child_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('theme_id')->constrained()->cascadeOnDelete();
            $table->primary(['child_profile_id', 'theme_id']);
        });

        /** Vidéos explicitement autorisées ou bloquées par le parent. */
        // Contenus autorisés ou bloqués individuellement pour un enfant.
        Schema::create('child_profile_content', function (Blueprint $table) {
            $table->foreignId('child_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('content_id')->constrained()->cascadeOnDelete();
            $table->string('rule', 10); // allowed | blocked
            $table->timestamps();
            $table->primary(['child_profile_id', 'content_id']);
        });

        // Demandes d’accord parental par e-mail (ados de 13–14 ans) ; seul le hash du jeton est stocké.

        Schema::create('parental_consents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teen_id')->constrained('users')->cascadeOnDelete();
            $table->string('parent_email');
            $table->string('token_hash', 64)->unique();
            $table->string('status', 20)->default('pending')->index(); // pending | accepted | refused | expired
            $table->timestamp('expires_at');
            $table->timestamp('responded_at')->nullable();
            $table->string('responder_ip', 45)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('parental_consents');
        Schema::dropIfExists('child_profile_content');
        Schema::dropIfExists('child_profile_theme');
        Schema::dropIfExists('child_profiles');
    }
};
