<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ContentStatus;
use App\Enums\ReportStatus;
use App\Enums\UserStatus;
use App\Models\Comment;
use App\Models\Content;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Report;
use App\Models\User;
use App\Services\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** 20 · Signalements, commentaires et messages privés. */
class ModerationController extends AdminController
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly Notifier $notifier) {}

    /* ---------- Signalements ---------- */

    /** Liste des signalements (contenus, commentaires, messages, comptes). */
    public function reports(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(ReportStatus::class)],
            'type' => ['nullable', Rule::in(['content', 'comment', 'message', 'user'])],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $page = Report::with(['reportable', 'reporter:id,pseudo,role', 'childProfile:id,name,age', 'handler:id,pseudo'])
            ->when($filters['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->when($filters['type'] ?? null, fn ($q, $t) => $q->where('reportable_type', $t))
            ->when($this->like($filters['q'] ?? null), fn ($q, $like) => $q->where('details', 'like', $like))
            ->orderByRaw("CASE status WHEN 'new' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END")
            ->latest()->paginate(20)->withQueryString();

        return Inertia::render('admin/signalements', [
            'reports' => $this->paginated($page, fn (Report $r) => [
                'id' => $r->id,
                'type' => $r->reportable_type,
                'kind' => $r->type,
                'target' => $this->target($r),
                'reason' => $r->reason->label(),
                'details' => $r->details,
                'reporter' => $r->childProfile
                    ? "Profil enfant ({$r->childProfile->age} ans) · parent {$r->reporter?->pseudo}"
                    : ($r->reporter ? "{$r->reporter->pseudo} · {$r->reporter->role->label()}" : 'Compte supprimé'),
                'reporter_id' => $r->reporter_id,
                'status' => $r->status->value,
                'status_label' => $r->status->label(),
                'resolution_note' => $r->resolution_note,
                'handler' => $r->handler?->pseudo,
                'created_at' => $r->created_at?->diffForHumans(),
            ]),
            'filters' => $filters,
            'counts' => [
                'new' => Report::where('status', 'new')->count(),
                'in_progress' => Report::where('status', 'in_progress')->count(),
                'resolved_week' => Report::where('status', 'resolved')->where('handled_at', '>=', now()->subWeek())->count(),
            ],
        ]);
    }

    /**
     * Traiter un signalement, avec une action facultative sur l'élément signalé :
     * hide (masquer le contenu / commentaire / message), delete, suspend (l'auteur).
     */
    public function updateReport(Request $request, Report $report): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::enum(ReportStatus::class)],
            'resolution_note' => ['nullable', 'string', 'max:1000'],
            'action' => ['nullable', Rule::in(['hide', 'delete', 'suspend'])],
        ]);

        $target = $report->reportable;
        $action = $data['action'] ?? null;
        if ($action && $target) {
            $this->applyAction($target, $action, $data['resolution_note'] ?? 'Signalement #'.$report->id);
        }

        $report->forceFill([
            'status' => $data['status'],
            'resolution_note' => $data['resolution_note'] ?? null,
            'handled_by' => $this->admin($request)->id,
            'handled_at' => now(),
        ])->save();

        // Les autres signalements ouverts sur le même élément suivent la décision.
        if ($action && in_array($data['status'], ['resolved', 'dismissed'], true)) {
            Report::where('reportable_type', $report->reportable_type)->where('reportable_id', $report->reportable_id)
                ->whereIn('status', ['new', 'in_progress'])->update(['status' => $data['status'], 'handled_by' => $this->admin($request)->id, 'handled_at' => now()]);
        }

        $this->log('report.update', $report, ['status' => $data['status'], 'action' => $action]);

        // Le signaleur est informé de la décision (sans jamais révéler l'identité de la personne signalée).
        if (in_array($data['status'], ['resolved', 'dismissed'], true) && $report->reporter && ! $report->child_profile_id) {
            $this->notifier->send(
                $report->reporter,
                'report',
                $data['status'] === 'resolved' ? 'Ton signalement a été traité' : 'Ton signalement a été examiné',
                $data['status'] === 'resolved' ? 'L’équipe Tik Tak a pris des mesures. Merci de nous aider à garder Tik Tak sûr.' : 'L’équipe Tik Tak n’a pas relevé d’infraction aux règles.',
                ['type' => 'reports'],
                $data['resolution_note'] ?? null,
            );
        }

        return $this->done('Signalement mis à jour.');
    }

    /* ---------- Commentaires ---------- */

    /** Liste des commentaires à modérer. */
    public function comments(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100'], 'hidden' => ['nullable', 'boolean']]);
        $page = Comment::with(['user:id,pseudo,role', 'content:id,slug,title'])->withCount('reports')
            ->when($this->like($filters['q'] ?? null), fn ($q, $like) => $q->where('body', 'like', $like))
            ->when(isset($filters['hidden']), fn ($q) => $q->where('is_hidden', (bool) $filters['hidden']))
            ->latest()->paginate(30)->withQueryString();

        return Inertia::render('admin/commentaires', [
            'comments' => $this->paginated($page, fn (Comment $c) => [
                'id' => $c->id, 'body' => $c->body, 'is_hidden' => $c->is_hidden, 'reports' => $c->reports_count,
                'user' => $c->user?->pseudo, 'user_id' => $c->user_id,
                'content' => $c->content?->title, 'content_slug' => $c->content?->slug,
                'created_at' => $c->created_at?->format('d/m/Y H:i'),
            ]),
            'filters' => $filters,
        ]);
    }

    /** Masquer (avec un motif envoyé à l'auteur) ou rétablir un commentaire. */
    public function toggleComment(Request $request, Comment $comment): RedirectResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $comment->forceFill(['is_hidden' => ! $comment->is_hidden])->save();
        $this->log($comment->is_hidden ? 'comment.hide' : 'comment.show', $comment, array_filter($data));
        $this->notifier->commentDecision($comment, $comment->is_hidden ? 'hidden' : 'restored', $data['reason'] ?? null);

        return $this->done($comment->is_hidden ? 'Commentaire masqué. Son auteur a été prévenu.' : 'Commentaire rétabli.');
    }

    /** Supprime un commentaire et prévient son auteur. */
    public function destroyComment(Request $request, Comment $comment): RedirectResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $this->log('comment.delete', null, ['body' => mb_substr($comment->body, 0, 120), 'user_id' => $comment->user_id, 'reason' => $data['reason'] ?? null]);
        $this->notifier->commentDecision($comment, 'deleted', $data['reason'] ?? null);
        Content::whereKey($comment->content_id)->where('comments_count', '>', 0)->decrement('comments_count');
        $comment->delete();

        return $this->done('Commentaire supprimé. Son auteur a été prévenu.');
    }

    /* ---------- Messages privés ---------- */

    /** Conversations privées, filtrables par pseudo ou « signalées uniquement ». */
    public function conversations(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:60'], 'reported' => ['nullable', 'boolean']]);
        $page = Conversation::with('users:id,pseudo,role')->withCount('messages')
            ->when($this->like($filters['q'] ?? null), fn ($q, $like) => $q->whereHas('users', fn ($u) => $u->where('pseudo', 'like', $like)))
            ->when($filters['reported'] ?? false, fn ($q) => $q->whereHas('messages.reports'))
            ->orderByDesc('last_message_at')->paginate(25)->withQueryString();

        return Inertia::render('admin/messages', [
            'conversations' => $this->paginated($page, fn (Conversation $c) => [
                'id' => $c->id,
                'users' => $c->users->map(fn ($u) => ['id' => $u->id, 'pseudo' => $u->pseudo, 'role' => $u->role->label()]),
                'messages' => $c->messages_count,
                'reported' => $c->messages()->whereHas('reports')->count(),
                'last_message_at' => $c->last_message_at?->format('d/m/Y H:i'),
            ]),
            'filters' => $filters,
        ]);
    }

    /** Lecture d'une conversation : accès tracé dans le journal (données privées). */
    public function conversation(Request $request, Conversation $conversation): Response
    {
        $this->log('conversation.view', null, ['conversation_id' => $conversation->id]);

        return Inertia::render('admin/conversation', [
            'conversation' => [
                'id' => $conversation->id,
                'users' => $conversation->users()->get(['users.id', 'pseudo'])->map->only(['id', 'pseudo']),
                'messages' => $conversation->messages()->with('user:id,pseudo')->withCount('reports')->oldest('id')->limit(500)->get()
                    ->map(fn (Message $m) => [
                        'id' => $m->id, 'body' => $m->body, 'user' => $m->user?->pseudo, 'user_id' => $m->user_id,
                        'is_hidden' => $m->is_hidden, 'reports' => $m->reports_count, 'created_at' => $m->created_at?->format('d/m/Y H:i'),
                    ]),
            ],
        ]);
    }

    /** Masque ou réaffiche un message privé. */
    public function toggleMessage(Request $request, Message $message): RedirectResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $message->forceFill(['is_hidden' => ! $message->is_hidden])->save();
        $this->log($message->is_hidden ? 'message.hide' : 'message.show', $message, array_filter($data));
        $this->notifier->messageDecision($message, $message->is_hidden ? 'hidden' : 'restored', $data['reason'] ?? null);

        return $this->done($message->is_hidden ? 'Message masqué. Son auteur a été prévenu.' : 'Message rétabli.');
    }

    /** Supprime un message privé. */
    public function destroyMessage(Request $request, Message $message): RedirectResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $this->log('message.delete', null, ['conversation_id' => $message->conversation_id, 'user_id' => $message->user_id, 'reason' => $data['reason'] ?? null]);
        $this->notifier->messageDecision($message, 'deleted', $data['reason'] ?? null);
        $message->delete();

        return $this->done('Message supprimé. Son auteur a été prévenu.');
    }

    /* ---------- Outils ---------- */

    /** @return array<string, mixed>|null */
    private function target(Report $r): ?array
    {
        $t = $r->reportable;

        return match (true) {
            $t instanceof Content => ['label' => $t->title, 'theme' => $t->theme?->slug, 'link' => route('admin.contents.index', ['selected' => $t->slug]), 'status' => $t->status->value],
            $t instanceof Comment => ['label' => '« '.mb_substr($t->body, 0, 100).' »', 'link' => route('admin.comments.index', ['q' => mb_substr($t->body, 0, 30)]), 'status' => $t->is_hidden ? 'hidden' : 'visible'],
            $t instanceof Message => ['label' => '« '.mb_substr($t->body, 0, 100).' »', 'link' => route('admin.conversations.show', $t->conversation_id), 'status' => $t->is_hidden ? 'hidden' : 'visible'],
            $t instanceof User => ['label' => "Compte {$t->pseudo}", 'link' => route('admin.users.show', $t), 'status' => $t->status->value],
            default => null,
        };
    }

    /** Action sur l'élément signalé ; son auteur reçoit une notification avec le motif. */
    private function applyAction(mixed $target, string $action, string $reason): void
    {
        if ($action === 'suspend') {
            $author = $target instanceof User ? $target : ($target->creator ?? $target->user ?? null);
            if ($author instanceof User && ! $author->isAdmin()) {
                $author->forceFill(['status' => UserStatus::Suspended, 'suspension_reason' => $reason])->save();
                $author->tokens()->delete();
                $this->log('user.suspend', $author, ['reason' => $reason]);
                $this->notifier->send($author, 'account', 'Ton compte a été suspendu', 'Tu ne peux plus utiliser Tik Tak tant que l’équipe n’a pas réactivé ton compte.', ['type' => 'profile'], $reason);
            }

            return;
        }

        if ($action === 'delete' && ! $target instanceof User) {
            match (true) {
                $target instanceof Content => $this->notifier->contentDecision($target, 'deleted', $reason),
                $target instanceof Comment => $this->notifier->commentDecision($target, 'deleted', $reason),
                $target instanceof Message => $this->notifier->messageDecision($target, 'deleted', $reason),
                default => null,
            };
            if ($target instanceof Comment) {
                Content::whereKey($target->content_id)->where('comments_count', '>', 0)->decrement('comments_count');
            }
            $this->log(class_basename($target).'.delete', null, ['id' => $target->getKey(), 'reason' => $reason]);
            $target->delete();

            return;
        }

        if ($action === 'hide') {
            match (true) {
                $target instanceof Content => $target->forceFill(['status' => ContentStatus::Hidden, 'rejection_reason' => $reason])->save(),
                $target instanceof Comment, $target instanceof Message => $target->forceFill(['is_hidden' => true])->save(),
                default => null,
            };
            if ($target instanceof Content) {
                $this->log('content.hide', $target, ['reason' => $reason]);
                $this->notifier->contentDecision($target, 'hidden', $reason);
            } elseif ($target instanceof Comment) {
                $this->notifier->commentDecision($target, 'hidden', $reason);
            } elseif ($target instanceof Message) {
                $this->notifier->messageDecision($target, 'hidden', $reason);
            }
        }
    }
}
