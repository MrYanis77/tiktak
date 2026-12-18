<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Notifications des comptes (actions de l'équipe, messages, commentaires, abonnés)
 * et blocages entre comptes (messagerie).
 */
return new class extends Migration
{
    public function up(): void
    {
        // Table standard des notifications « database » de Laravel.
        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['notifiable_type', 'notifiable_id', 'read_at']);
        });

        Schema::create('user_blocks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();         // qui bloque
            $table->foreignId('blocked_id')->constrained('users')->cascadeOnDelete(); // compte bloqué
            $table->timestamps();
            $table->unique(['user_id', 'blocked_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_blocks');
        Schema::dropIfExists('notifications');
    }
};
