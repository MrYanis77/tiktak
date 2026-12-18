<?php

namespace App\Notifications;

use App\Models\User;
use App\Services\ParentalConsentService;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** E-mail envoyé au parent d'un mineur de 13 ou 14 ans (écran 43). */
class ParentalConsentRequested extends Notification
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly User $teen, private readonly string $token) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /** E-mail envoyé au parent avec le lien d’accord. */
    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("{$this->teen->pseudo} souhaite utiliser Tik Tak")
            ->greeting('Bonjour,')
            ->line("{$this->teen->pseudo}, {$this->teen->age()} ans, souhaite créer un compte Tik Tak et vous demande votre accord.")
            ->line('Tik Tak propose un espace adapté aux 13–17 ans : vidéos classées par âge, aucun contenu 18+, pseudonyme public sans photo.')
            ->action('Répondre à la demande', route('parental-consent.show', $this->token))
            ->line('Ce lien est valable '.ParentalConsentService::VALID_DAYS.' jours. Sans réponse de votre part, le compte reste inactif.')
            ->line('Si vous ne connaissez pas cette personne, ignorez simplement cet e-mail.');
    }
}
