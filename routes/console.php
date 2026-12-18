<?php

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
 * Accès au back-office : crée un super-administrateur ou change son mot de passe.
 * Le mot de passe est saisi de façon masquée (jamais passé en argument ni affiché).
 *   php artisan tiktak:admin                      → compte ADMIN_EMAIL du .env
 *   php artisan tiktak:admin moi@exemple.fr
 */
Artisan::command('tiktak:admin {email?}', function (?string $email = null) {
    $email = mb_strtolower($email ?? (string) env('ADMIN_EMAIL', 'admin@flow.local'));
    $user = User::where('email', $email)->first();
    if ($user && ! $user->isAdmin()) {
        $this->error("{$email} est un compte de l’application, pas un administrateur.");

        return 1;
    }

    $password = $this->secret('Nouveau mot de passe (12 caractères, majuscule, minuscule, chiffre, caractère spécial)');
    $errors = Validator::make(['password' => $password], ['password' => ['required', Password::defaults()]])->errors();
    if ($errors->isNotEmpty()) {
        $this->error($errors->first('password'));

        return 1;
    }

    $user ??= new User(['pseudo' => 'admin'.random_int(100, 999), 'name' => 'Administrateur Tik Tak', 'email' => $email]);
    $user->password = $password;
    $user->role = UserRole::Admin;
    $user->is_super_admin = true;
    $user->status = UserStatus::Active;
    $user->email_verified_at ??= now();
    $user->save();

    $this->info("Administrateur prêt : {$email}. Connexion : ".url('/admin/login'));

    return 0;
})->purpose('Créer un administrateur ou changer son mot de passe');

/*
 * Vérifie l'envoi des e-mails (accord parental, mot de passe oublié) avec la configuration du .env.
 *   php artisan tiktak:mail-test moi@exemple.fr
 */
Artisan::command('tiktak:mail-test {to}', function (string $to) {
    $mailer = config('mail.default');
    $this->line("Service d’envoi : {$mailer} · serveur ".config('mail.mailers.smtp.host').':'.config('mail.mailers.smtp.port'));
    try {
        Mail::raw('Ceci est un e-mail de test envoyé par Tik Tak. Si tu le lis, les e-mails (accord parental, mot de passe oublié) fonctionnent.', function ($m) use ($to) {
            $m->to($to)->subject('Tik Tak · e-mail de test');
        });
    } catch (Throwable $e) {
        $this->error('Échec de l’envoi : '.$e->getMessage());

        return 1;
    }
    $this->info($mailer === 'log'
        ? 'Aucun e-mail réel n’est parti : MAIL_MAILER=log écrit les e-mails dans storage/logs/laravel.log.'
        : "E-mail envoyé à {$to} (pense aux courriers indésirables). Si le .env est en « failover » et que le serveur SMTP refuse, il a été écrit dans storage/logs/laravel.log.");

    return 0;
})->purpose('Envoyer un e-mail de test');
