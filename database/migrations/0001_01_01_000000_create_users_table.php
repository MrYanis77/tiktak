<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Comptes Tik Tak : majeurs (18+), mineurs (13–17 ans) et administrateurs du back-office.
     * Les enfants de moins de 13 ans n'ont pas de compte (voir child_profiles).
     */
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('pseudo', 30)->unique();
            $table->string('name', 100)->nullable();
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->date('birthdate')->nullable();
            $table->string('role', 20)->default('adult')->index();          // adult | teen | admin
            $table->boolean('is_super_admin')->default(false);
            $table->string('status', 20)->default('active')->index();       // active | pending_consent | suspended
            $table->string('suspension_reason')->nullable();
            $table->string('bio', 160)->nullable();
            $table->string('avatar_path')->nullable();
            $table->unsignedInteger('points')->default(0);
            $table->unsignedInteger('streak_days')->default(0);
            $table->date('last_active_on')->nullable();
            $table->boolean('leaderboard_opt_in')->default(true);
            $table->string('appearance', 10)->default('system');            // clair | sombre | system
            $table->unsignedSmallInteger('daily_limit_min')->default(45);
            $table->unsignedSmallInteger('reminder_before_min')->default(10);
            $table->boolean('allow_messages')->default(true);
            $table->timestamp('last_login_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');
    }
};
