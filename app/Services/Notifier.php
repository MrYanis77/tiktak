<?php

namespace App\Services;

use App\Enums\ContentStatus;
use App\Models\Comment;
use App\Models\Content;
use App\Models\Message;
use App\Models\User;
use App\Notifications\FlowNotification;
use Illuminate\Support\Str;

/**
 * Point unique d'envoi des notifications in-app : actions de l'équipe sur un compte ou un contenu,
 * et activité qui concerne l'utilisateur (messages, commentaires, réponses, abonnés).
 * Jamais de notification aux administrateurs ni à soi-même.
 */
class Notifier
{
    /** @param  array{type: string, id?: string|int|null}|null  $link */
    public function send(?User $to, string $kind, string $title, ?string $body = null, ?array $link = null, ?string $reason = null, ?User $actor = null): void
    {
        if (! $to || $to->isAdmin() || ($actor && $actor->id === $to->id)) {
            return;
        }
        $to->notify(new FlowNotification($kind, $title, $body, $link, $reason ? Str::limit($reason, 1000) : null));
    }

    /* ---------- Décisions de l'équipe sur un contenu ---------- */

    /**
     * Changement de statut d'une vidéo créée par un utilisateur.
     * `deleted` : le contenu n'existe plus, la notification garde son titre et le motif.
     */
    public function contentDecision(Content $content, string $decision, ?string $reason = null): void
    {
        $creator = $content->creator;
        if (! $creator || $creator->isAdmin()) {
            return;
        }

        [$title, $body] = match ($decision) {
            'published' => ['Ta vidéo est publiée', "« {$content->title} » est maintenant visible dans le Flux."],
            'rejected' => ['Ta vidéo a été refusée', "« {$content->title} » n’a pas été publiée."],
            'hidden' => ['Ta vidéo a été masquée', "« {$content->title} » n’est plus visible dans l’application."],
            'deleted' => ['Ta vidéo a été supprimée', "« {$content->title} » a été supprimée par l’équipe Tik Tak."],
            'updated' => ['Ta vidéo a été modifiée', "L’équipe Tik Tak a modifié « {$content->title} »."],
            'quiz' => ['Le quiz de ta vidéo a été modifié', "L’équipe Tik Tak a modifié le quiz de « {$content->title} »."],
            default => ['Ta vidéo a changé de statut', "« {$content->title} » : {$content->status->label()}."],
        };

        $link = $decision === 'deleted' ? null : ['type' => $content->status === ContentStatus::Published ? 'content' : 'creation', 'id' => $content->slug];
        $this->send($creator, 'moderation', $title, $body, $link, $reason);
    }

    /** Prévient l’auteur qu’un commentaire a été masqué ou supprimé. */
    public function commentDecision(Comment $comment, string $decision, ?string $reason = null): void
    {
        $content = $comment->content;
        [$title, $body] = match ($decision) {
            'hidden' => ['Ton commentaire a été masqué', 'Il n’est plus visible des autres utilisateurs.'],
            'restored' => ['Ton commentaire a été rétabli', 'Il est de nouveau visible.'],
            default => ['Ton commentaire a été supprimé', 'Il a été retiré par l’équipe Tik Tak.'],
        };
        $excerpt = '« '.Str::limit($comment->body, 80).' »'.($content ? " sur « {$content->title} »" : '');

        $this->send($comment->user, 'moderation', $title, "{$excerpt}. {$body}", $content && $decision !== 'deleted' ? ['type' => 'content', 'id' => $content->slug] : null, $reason);
    }

    /** Prévient l’expéditeur qu’un message a été masqué ou supprimé. */
    public function messageDecision(Message $message, string $decision, ?string $reason = null): void
    {
        $title = match ($decision) {
            'hidden' => 'Un de tes messages a été masqué',
            'restored' => 'Un de tes messages a été rétabli',
            default => 'Un de tes messages a été supprimé',
        };
        $this->send($message->user, 'moderation', $title, '« '.Str::limit($message->body, 80).' »', ['type' => 'conversation', 'id' => $message->conversation_id], $reason);
    }

    /* ---------- Activité ---------- */

    /** Nouveau message privé reçu. */
    public function newMessage(Message $message, User $recipient): void
    {
        $sender = $message->user;
        $this->send($recipient, 'message', "Nouveau message de @{$sender?->pseudo}", Str::limit($message->body, 120), ['type' => 'conversation', 'id' => $message->conversation_id], null, $sender);
    }

    /** Nouveau commentaire (ou réponse) sur un contenu. */
    public function newComment(Comment $comment): void
    {
        $content = $comment->content;
        $author = $comment->user;
        $link = ['type' => 'content', 'id' => $content->slug];
        $parent = $comment->parent;

        // Réponse à un commentaire : l'auteur du commentaire d'origine est prévenu.
        if ($parent && $parent->user_id !== $author?->id) {
            $this->send($parent->user, 'reply', "@{$author?->pseudo} a répondu à ton commentaire", Str::limit($comment->body, 120), $link, null, $author);
        }
        // Commentaire sur ma vidéo (sauf si je suis déjà prévenu comme auteur du commentaire parent).
        if ($content->creator && $content->user_id !== $parent?->user_id) {
            $this->send($content->creator, 'comment', "@{$author?->pseudo} a commenté ta vidéo", "« {$content->title} » : ".Str::limit($comment->body, 100), $link, null, $author);
        }
    }

    /** Nouvel abonné. */
    public function newFollower(User $followed, User $follower): void
    {
        $this->send($followed, 'follower', "@{$follower->pseudo} te suit", 'Abonne-toi en retour pour pouvoir échanger des messages.', ['type' => 'creator', 'id' => $follower->id], null, $follower);
    }
}
