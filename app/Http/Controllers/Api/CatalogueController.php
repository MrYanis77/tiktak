<?php

namespace App\Http\Controllers\Api;

use App\Enums\ReportReason;
use App\Http\Resources\ContentResource;
use App\Http\Resources\PublicUserResource;
use App\Http\Resources\SourceResource;
use App\Http\Resources\ThemeResource;
use App\Models\Report;
use App\Models\Source;
use App\Models\Theme;
use App\Models\User;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Onglet Explorer : 08 Catalogue, 09 Fiche source, profils de créateurs. */
class CatalogueController extends ApiController
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly Notifier $notifier) {}

    /** 08 · Recherche (?q=), filtre par thème (?theme=), suggestions et thèmes */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'theme' => ['nullable', 'string', 'exists:themes,slug'],
        ]);
        $q = trim((string) ($data['q'] ?? ''));

        $query = $this->visibleContents($request);
        if ($q !== '') {
            $like = '%'.addcslashes($q, '%_\\').'%';
            $query->where(fn ($w) => $w->where('title', 'like', $like)->orWhere('summary', 'like', $like)->orWhere('author', 'like', $like));
        }
        if (! empty($data['theme'])) {
            $query->whereHas('theme', fn ($t) => $t->where('slug', $data['theme']));
        }

        $results = ($q !== '' || ! empty($data['theme']))
            ? $query->orderByDesc('views_count')->limit(40)->get()
            : $query->orderByDesc('views_count')->limit(12)->get();

        return $this->ok([
            'suggestions' => Theme::active()->limit(3)->pluck('label'),
            'themes' => ThemeResource::collection(Theme::active()->get()),
            'results' => ContentResource::collection($results),
            'trending' => $q === '' && empty($data['theme']),
        ]);
    }

    /** 09 · Fiche source */
    public function source(Request $request, string $source): JsonResponse
    {
        $model = Source::where('slug', $source)->where('is_active', true)->firstOrFail();
        $contents = $this->visibleContents($request)->where('source_id', $model->id)->latest('published_at')->limit(30)->get();

        return $this->ok([
            ...(new SourceResource($model))->resolve($request),
            'contents' => ContentResource::collection($contents),
        ]);
    }

    /** Profil public d'un créateur et ses vidéos publiées. */
    public function creator(Request $request, User $user): JsonResponse
    {
        abort_if($user->isAdmin() || ! $user->isActive(), 404);
        $me = $this->childSession($request) ? null : $this->user($request);

        $user->loadCount(['followers', 'following', 'contents' => fn ($q) => $q->published()]);
        if ($me) {
            $user->setAttribute('is_following', $me->following()->whereKey($user->id)->exists());
        }

        $contents = $this->visibleContents($request)->where('user_id', $user->id)->latest('published_at')->limit(60)->get();

        return $this->ok([
            ...(new PublicUserResource($user))->resolve($request),
            'is_blocked' => $me ? $me->blockedUsers()->whereKey($user->id)->exists() : false,
            'likes_count' => (int) $user->contents()->published()->sum('likes_count'),
            'contents' => ContentResource::collection($contents),
        ]);
    }

    /** Suivre un créateur. */
    public function follow(Request $request, User $user): JsonResponse
    {
        $me = $this->user($request);
        abort_if($user->id === $me->id, 422, 'Tu ne peux pas te suivre toi-même.');
        abort_if($user->isAdmin() || ! $user->isActive(), 404);

        abort_if($me->isBlockedWith($user), 403, 'Tu ne peux pas suivre ce compte.');

        $attached = $me->following()->syncWithoutDetaching([$user->id])['attached'];
        if ($attached !== []) {
            $this->notifier->newFollower($user, $me);
        }

        return $this->ok(['following' => true, 'followers_count' => $user->followers()->count()]);
    }

    /** S'abonner à « Admin » : les vidéos publiées par l'équipe Tik Tak arrivent dans l'onglet Abonnements. */
    public function followTeam(Request $request): JsonResponse
    {
        $this->user($request)->forceFill(['follows_team' => true])->save();

        return $this->ok(['following' => true]);
    }

    /** Ne plus suivre le compte officiel « Admin ». */
    public function unfollowTeam(Request $request): JsonResponse
    {
        $this->user($request)->forceFill(['follows_team' => false])->save();

        return $this->ok(['following' => false]);
    }

    /**
     * Bloquer un compte : il ne peut plus m'écrire ni me suivre, et nos abonnements mutuels sont retirés.
     */
    public function block(Request $request, User $user): JsonResponse
    {
        $me = $this->user($request);
        abort_if($user->id === $me->id, 422, 'Tu ne peux pas te bloquer toi-même.');
        abort_if($user->isAdmin(), 404);

        $me->blockedUsers()->syncWithoutDetaching([$user->id]);
        $me->following()->detach($user->id);
        $user->following()->detach($me->id);

        return $this->ok(['blocked' => true, 'message' => "@{$user->pseudo} est bloqué. Il ne peut plus te contacter."]);
    }

    /** Débloquer un utilisateur. */
    public function unblock(Request $request, User $user): JsonResponse
    {
        $this->user($request)->blockedUsers()->detach($user->id);

        return $this->ok(['blocked' => false, 'message' => "@{$user->pseudo} est débloqué."]);
    }

    /** Comptes que j'ai bloqués. */
    public function blocks(Request $request): JsonResponse
    {
        return $this->ok(PublicUserResource::collection($this->user($request)->blockedUsers()->orderBy('pseudo')->get()));
    }

    /** Ne plus suivre un créateur. */
    public function unfollow(Request $request, User $user): JsonResponse
    {
        $this->user($request)->following()->detach($user->id);

        return $this->ok(['following' => false, 'followers_count' => $user->followers()->count()]);
    }

    /** Signaler un compte (harcèlement, usurpation…). */
    public function report(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', Rule::enum(ReportReason::class)->except([ReportReason::Playback])],
            'details' => ['nullable', 'string', 'max:1000'],
        ]);
        $report = new Report(['type' => 'report', 'reason' => $data['reason'], 'details' => $data['details'] ?? null, 'reporter_id' => $this->user($request)->id]);
        $report->reportable()->associate($user)->save();

        return $this->message('Merci, notre équipe va examiner ce compte.', 201);
    }

    /** Comptes suivis (pour la messagerie et l'onglet Abonnements). */
    public function following(Request $request): JsonResponse
    {
        $users = $this->user($request)->following()->where('status', 'active')->orderBy('pseudo')->get();

        return $this->ok(PublicUserResource::collection($users));
    }
}
