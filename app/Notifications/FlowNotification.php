<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/**
 * Notification affichée dans l'application (onglet Profil › Notifications).
 *
 * `kind` : moderation (décision de l'équipe), account (profil modifié), message,
 * comment, reply, follower, report (signalement traité).
 * `link` : écran à ouvrir — {type: content|creation|conversation|profile|reports|creator, id?}.
 */
class FlowNotification extends Notification
{
    /**
     * @param  array{type: string, id?: string|int|null}|null  $link
     */
    public function __construct(
        public string $kind,
        public string $title,
        public ?string $body = null,
        public ?array $link = null,
        public ?string $reason = null,
    ) {
        // Identifiant ordonné dans le temps : tri fiable même pour deux notifications de la même seconde.
        $this->id = (string) Str::orderedUuid();
    }

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'title' => $this->title,
            'body' => $this->body,
            'reason' => $this->reason,
            'link' => $this->link,
        ];
    }
}
