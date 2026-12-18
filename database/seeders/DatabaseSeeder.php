<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    /**
     * php artisan migrate --seed
     * Crée les thèmes, les sources, le super-administrateur et (hors production) des données de démonstration.
     */
    public function run(): void
    {
        $this->call(ThemeSeeder::class);
        $this->call(SourceSeeder::class);

        $email = mb_strtolower((string) env('ADMIN_EMAIL', 'admin@flow.local'));
        $password = (string) env('ADMIN_PASSWORD') ?: Str::password(16, symbols: false);

        if (! User::where('email', $email)->exists()) {
            $admin = new User(['pseudo' => 'admin', 'name' => 'Administrateur Tik Tak', 'email' => $email, 'password' => $password]);
            $admin->role = UserRole::Admin;
            $admin->is_super_admin = true;
            $admin->email_verified_at = now();
            $admin->save();

            $this->command?->info("Super-administrateur : {$email}");
            if (! env('ADMIN_PASSWORD')) {
                $this->command?->warn("Mot de passe généré (à noter, il ne sera plus affiché) : {$password}");
            }
        }

        if (! app()->isProduction()) {
            $this->call(DemoSeeder::class);
        }
    }
}
