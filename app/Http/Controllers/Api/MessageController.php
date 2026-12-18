<?php

namespace App\Http\Controllers\Api;

use App\Enums\ReportReason;
use App\Http\Resources\PublicUserResource;
use App\Models\AppSetting;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Report;
use App\Models\User;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Onglet Messages : conversations privées à deux.
 *
 * Règles de sécurité : abonnement mutuel obligatoire, le destinataire doit accepter
 * les messages, et aucun échange privé entre un majeur et un mineur.
 */
class MessageController extends ApiController
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly Notifier $notifier) {}

    /** Liste des conversations, du plus récent au plus ancien. */
    public function index(Request $request): JsonResponse
    {
        $me = $this->user($request);

        $conversations = $me->conversations()
            ->with(['users' => fn ($q) => $q->whereKeyNot($me->id), 'latestMessage'])
            ->orderByDesc('last_message_at')
            ->limit(100)->get();

        $data = $conversations->map(function (Conversation $c) use ($me) {
            $lastRead = $c->pivot->last_read_at;
            $unread = $c->messages()->where('user_id', '!=', $me->id)->where('is_hidden', false)
                ->when($lastRead, fn ($q) => $q->where('created_at', '>', $lastRead))->count();
            $other = $c->users->first();

            return [
                'id' => $c->id,
                'user' => $other ? new PublicUserResource($other) : null,
                'last' => $c->latestMessage && ! $c->latestMessage->is_hidden ? $c->latestMessage->body : null,
                'last_at' => $c->last_message_at?->toIso8601String(),
                'unread' => $unread,
            ];
        });

        return response()->json(['data' => $data, 'meta' => ['unread_total' => $data->sum('unread')]]);
    }

    /** Ouvrir (ou retrouver) une conversation avec un compte. */
    public function store(Request $request): JsonResponse
    {
        $me = $this->user($request);
        abort_unless((bool) AppSetting::get('messages_enabled'), 403, 'La messagerie est désactivée pour le moment.');
        $data = $request->validate(['user_id' => ['required', 'integer', Rule::exists('users', 'id')]]);
        $other = User::findOrFail($data['user_id']);

        $this->ensureCanMessage($me, $other);

        $existing = $me->conversations()->whereHas('users', fn ($q) => $q->whereKey($other->id))
            ->has('users', '=', 2)->first();

        $conversation = $existing ?? DB::transaction(function () use ($me, $other) {
            $c = Conversation::create();
            $c->users()->attach([$me->id, $other->id]);

            return $c;
        });

        return $this->ok(['id' => $conversation->id, 'user' => new PublicUserResource($other)], $existing ? 200 : 201);
    }

    /** Messages d'une conversation (?after_id= pour ne récupérer que les nouveaux). */
    public function messages(Request $request, Conversation $conversation): JsonResponse
    {
        $me = $this->user($request);
        $this->authorizeParticipant($conversation, $me);
        $data = $request->validate(['after_id' => ['nullable', 'integer', 'min:0']]);

        $messages = $conversation->messages()->where('is_hidden', false)
            ->when($data['after_id'] ?? null, fn ($q, $after) => $q->where('id', '>', $after))
            ->latest('id')->limit(100)->get()->reverse()->values();

        $conversation->users()->updateExistingPivot($me->id, ['last_read_at' => now()]);
        $other = $conversation->users()->whereKeyNot($me->id)->first();

        // Ouvrir la conversation vaut lecture des notifications de ses messages.
        $me->unreadNotifications()->where('data->kind', 'message')->where('data->link->id', $conversation->id)->update(['read_at' => now()]);

        return $this->ok([
            'user' => $other ? new PublicUserResource($other) : null,
            'blocked_by_me' => $other ? $me->blockedUsers()->whereKey($other->id)->exists() : false,
            'blocked_me' => $other ? $me->blockedBy()->whereKey($other->id)->exists() : false,
            'messages' => $messages->map(fn (Message $m) => $this->payload($m, $me)),
        ]);
    }

    /** Envoie un message privé. */
    public function send(Request $request, Conversation $conversation): JsonResponse
    {
        $me = $this->user($request);
        $this->authorizeParticipant($conversation, $me);
        abort_unless((bool) AppSetting::get('messages_enabled'), 403, 'La messagerie est désactivée pour le moment.');

        $other = $conversation->users()->whereKeyNot($me->id)->first();
        abort_if($other === null, 410, 'Ce compte n’existe plus.');
        $this->ensureCanMessage($me, $other);

        $data = $request->validate(['body' => ['required', 'string', 'min:1', 'max:2000']]);

        $message = new Message(['body' => strip_tags(trim($data['body']))]);
        $message->user()->associate($me);
        $conversation->messages()->save($message);
        $conversation->update(['last_message_at' => now()]);
        $conversation->users()->updateExistingPivot($me->id, ['last_read_at' => now()]);
        $this->notifier->newMessage($message, $other);

        return $this->ok($this->payload($message, $me), 201);
    }

    /** Supprime son propre message. */
    public function destroy(Request $request, Message $message): JsonResponse
    {
        abort_unless($message->user_id === $this->user($request)->id, 403);
        $message->delete();

        return $this->message('Message supprimé.');
    }

    /** Signale un message à la modération. */
    public function report(Request $request, Message $message): JsonResponse
    {
        $me = $this->user($request);
        $this->authorizeParticipant($message->conversation, $me);
        $data = $request->validate([
            'reason' => ['required', Rule::enum(ReportReason::class)->except([ReportReason::Playback])],
            'details' => ['nullable', 'string', 'max:1000'],
        ]);

        $message->reports()->save(new Report(['type' => 'report', 'reason' => $data['reason'], 'details' => $data['details'] ?? null, 'reporter_id' => $me->id]));

        return $this->message('Merci, notre équipe va examiner ce message.', 201);
    }

    /** Vérifie que l’utilisateur fait partie de la conversation. */
    private function authorizeParticipant(Conversation $conversation, User $user): void
    {
        abort_unless($conversation->hasParticipant($user), 404);
    }

    /** Interdit d’écrire à soi-même, à un admin, à un compte inactif ou bloqué. */
    private function ensureCanMessage(User $me, User $other): void
    {
        abort_if($other->id === $me->id, 422, 'Tu ne peux pas t’écrire à toi-même.');
        abort_if($other->isAdmin() || ! $other->isActive(), 404);
        abort_if($me->blockedUsers()->whereKey($other->id)->exists(), 403, 'Tu as bloqué ce compte. Débloque-le pour lui écrire.');
        abort_if($me->blockedBy()->whereKey($other->id)->exists(), 403, 'Tu ne peux pas écrire à ce compte.');
        abort_if(! $other->allow_messages || ! $me->allow_messages, 403, 'Ce compte n’accepte pas les messages privés.');
        abort_if($me->role !== $other->role, 403, 'Les messages privés entre majeurs et mineurs ne sont pas autorisés.');

        $mutual = $me->following()->whereKey($other->id)->exists() && $other->following()->whereKey($me->id)->exists();
        abort_unless($mutual, 403, 'Vous devez vous suivre mutuellement pour échanger des messages.');
    }

    /** @return array<string, mixed> */
    private function payload(Message $m, User $me): array
    {
        return [
            'id' => $m->id,
            'body' => $m->body,
            'mine' => $m->user_id === $me->id,
            'created_at' => $m->created_at?->toIso8601String(),
        ];
    }
}
