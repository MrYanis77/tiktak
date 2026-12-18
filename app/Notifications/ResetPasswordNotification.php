<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Lien de réinitialisation du mot de passe : ouvre l'écran 23 de l'application
 * (lien profond tiktak://nouveau-mot-de-passe?token=…&email=…).
 */
class ResetPasswordNotification extends Notification
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly string $token) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /** E-mail contenant le lien de réinitialisation. */
    public function toMail(object $notifiable): MailMessage
    {
        $email = $notifiable->getEmailForPasswordReset();
        $url = rtrim((string) config('app.mobile_url'), '/').'/nouveau-mot-de-passe?'.http_build_query(['token' => $this->token, 'email' => $email]);
        $minutes = config('auth.passwords.users.expire');

        return (new MailMessage)
            ->subject('Réinitialiser ton mot de passe Tik Tak')
            ->line('Tu as demandé à réinitialiser le mot de passe de ton compte Tik Tak.')
            ->action('Choisir un nouveau mot de passe', $url)
            ->line("Ce lien expire dans {$minutes} minutes.")
            ->line('Si tu n’es pas à l’origine de cette demande, ignore cet e-mail : ton mot de passe reste inchangé.');
    }
}
