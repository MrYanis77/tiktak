<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChildProfile;
use App\Models\Content;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Base des contrôleurs de l'API mobile (réponses JSON { data: … }).
 */
abstract class ApiController extends Controller
{
    /** Réponse JSON standard { data: … }. */
    protected function ok(mixed $data = null, int $status = 200): JsonResponse
    {
        return response()->json(['data' => $data], $status);
    }

    /** Réponse JSON contenant uniquement un message. */
    protected function message(string $message, int $status = 200): JsonResponse
    {
        return response()->json(['message' => $message], $status);
    }

    /** Utilisateur authentifié par son jeton Sanctum. */
    protected function user(Request $request): User
    {
        /** @var User */
        return $request->user();
    }

    /** Profil enfant de la session en cours (jeton « child:{id} »), sinon null. */
    protected function childSession(Request $request): ?ChildProfile
    {
        return $request->attributes->get('child');
    }

    /**
     * Contenus visibles par le spectateur courant (compte ou profil enfant),
     * avec les relations utiles au flux et les drapeaux liked / saved.
     *
     * @return Builder<Content>
     */
    protected function visibleContents(Request $request): Builder
    {
        $child = $this->childSession($request);
        $query = $child ? $child->visibleContents() : Content::query()->visibleTo($this->user($request));

        $query->with(['theme', 'source', 'creator', 'quiz' => fn ($q) => $q->withCount('questions')]);

        if (! $child) {
            $userId = $this->user($request)->id;
            // Bouton « Suivre » du flux : on indique si le créateur est déjà suivi.
            $query->with(['creator' => fn ($q) => $q->withExists(['followers as is_following' => fn ($f) => $f->where('follower_id', $userId)])]);
            $query->withExists([
                'likers as is_liked' => fn ($q) => $q->where('users.id', $userId),
                'savers as is_saved' => fn ($q) => $q->where('users.id', $userId),
            ]);
        }

        return $query;
    }

    /** Charge un contenu visible par le spectateur courant ou renvoie 404. */
    protected function findVisible(Request $request, string $slug): Content
    {
        return $this->visibleContents($request)->where('slug', $slug)->firstOrFail();
    }
}
