<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/** Notifications de l'espace personnel (Profil › Notifications), relevées régulièrement par l'application. */
class NotificationController extends ApiController
{
    /** Les 100 dernières notifications, non lues en premier dans le compteur. */
    public function index(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $items = $user->notifications()->reorder()->orderByDesc('created_at')->orderByDesc('id')->limit(100)->get();

        return response()->json([
            'data' => $items->map(fn (DatabaseNotification $n) => $this->payload($n))->values(),
            'meta' => ['unread' => $user->unreadNotifications()->count()],
        ]);
    }

    /** Compteur léger pour la pastille (interrogé toutes les quelques secondes). */
    public function unreadCount(Request $request): JsonResponse
    {
        return $this->ok(['unread' => $this->user($request)->unreadNotifications()->count()]);
    }

    /** Marque une notification comme lue. */
    public function read(Request $request, string $id): JsonResponse
    {
        $notification = $this->user($request)->notifications()->whereKey($id)->firstOrFail();
        $notification->markAsRead();

        return $this->ok($this->payload($notification));
    }

    /** Marque une notification comme non lue. */
    public function unread(Request $request, string $id): JsonResponse
    {
        $notification = $this->user($request)->notifications()->whereKey($id)->firstOrFail();
        $notification->markAsUnread();

        return $this->ok($this->payload($notification));
    }

    /** Marque toutes les notifications comme lues. */
    public function readAll(Request $request): JsonResponse
    {
        $this->user($request)->unreadNotifications()->update(['read_at' => now()]);

        return $this->ok(['unread' => 0]);
    }

    /** @return array<string, mixed> */
    private function payload(DatabaseNotification $n): array
    {
        $data = $n->data;

        return [
            'id' => $n->id,
            'kind' => $data['kind'] ?? 'info',
            'title' => $data['title'] ?? '',
            'body' => $data['body'] ?? null,
            'reason' => $data['reason'] ?? null,
            'link' => $data['link'] ?? null,
            'read' => $n->read_at !== null,
            'created_at' => $n->created_at?->toIso8601String(),
        ];
    }
}
