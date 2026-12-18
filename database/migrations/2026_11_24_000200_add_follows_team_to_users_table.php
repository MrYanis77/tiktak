<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Abonnement à « Admin » (les vidéos publiées ou importées par l'équipe Tik Tak) :
 * elles apparaissent alors dans l'onglet Abonnements du Flux.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('follows_team')->default(false)->after('allow_messages');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('follows_team');
        });
    }
};
