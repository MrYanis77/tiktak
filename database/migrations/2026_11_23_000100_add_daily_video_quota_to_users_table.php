<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Quota de vidéos par jour choisi par chaque compte majeur ou mineur :
 * une fois atteint, le digest du jour est terminé et le Flux ne propose plus de vidéo.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedSmallInteger('daily_video_quota')->default(10)->after('reminder_before_min');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('daily_video_quota');
        });
    }
};
