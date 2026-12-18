<?php

namespace App\Http\Controllers\Api;

use App\Http\Resources\ChildProfileResource;
use App\Http\Resources\ContentResource;
use App\Models\AppSetting;
use App\Models\Content;
use App\Models\ContentView;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Onglet Flux : 05 Flux, 06 Fin de digest, 32 Flux enfant. */
class FeedController extends ApiController
{
    /**
     * 05 · Digest du jour.
     * ?feed=pour-toi (thèmes choisis) | abonnements (créateurs suivis) ; ?seed= pour varier l'ordre.
     *
     * Le digest est limité au quota de vidéos par jour choisi par le compte : une fois atteint,
     * plus aucune vidéo n'est proposée (digest.finished) jusqu'au lendemain.
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'feed' => ['nullable', 'in:pour-toi,abonnements'],
            'seed' => ['nullable', 'integer', 'min:0', 'max:2147483647'],
        ]);
        $user = $this->user($request);
        $quota = $user->daily_video_quota;
        $seenToday = $user->videosSeenToday();
        $remaining = max(0, $quota - $seenToday);
        $digest = ['position' => min($seenToday, $quota), 'size' => $quota, 'remaining' => $remaining, 'finished' => $remaining === 0];

        if ($remaining === 0) {
            return response()->json(['data' => [], 'digest' => $digest]);
        }

        $query = $this->visibleContents($request);

        if ($request->query('feed') === 'abonnements') {
            // Toutes les vidéos publiées des comptes suivis (pas seulement les formats courts),
            // plus celles de l'équipe Tik Tak (« Admin ») si le compte s'y est abonné.
            $followed = $user->following()->pluck('users.id');
            $query->where(fn (Builder $q) => $q
                ->whereIn('contents.user_id', $followed)
                ->when($user->follows_team, fn (Builder $t) => $t->orWhereIn('contents.origin', ['admin', 'import'])));
        } else {
            if (AppSetting::get('shorts_only_feed')) {
                $query->shorts();
            }
            $themeIds = $user->themes()->pluck('themes.id');
            // Thèmes choisis à l'inscription ; s'ils ne contiennent encore rien, on montre tout le catalogue.
            if ($themeIds->isNotEmpty() && (clone $query)->whereIn('theme_id', $themeIds)->exists()) {
                $query->whereIn('theme_id', $themeIds);
            }
        }

        $items = $this->varied($query, 'user_id', $user->id, $request->integer('seed', random_int(1, 1_000_000)))
            ->limit($remaining)
            ->get();

        return response()->json([
            'data' => ContentResource::collection($items),
            'digest' => $digest,
        ]);
    }

    /** 06 · Bilan de fin de digest + rappel de temps */
    public function summary(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $today = ContentView::where('user_id', $user->id)->whereDate('viewed_on', today());
        $quota = $user->daily_video_quota;

        return $this->ok([
            'digest' => ['position' => min($user->videosSeenToday(), $quota), 'size' => $quota],
            'points_today' => (int) $user->quizAttempts()->whereDate('created_at', today())->sum('points_awarded'),
            'streak_days' => $user->streak_days,
            'screen_time' => [
                'used_min' => (int) ceil((clone $today)->sum('watched_seconds') / 60),
                'limit_min' => $user->daily_limit_min,
                'reminder_before_min' => $user->reminder_before_min,
            ],
        ]);
    }

    /** 32 · Flux d'un profil enfant (session enfant uniquement) : même présentation que le flux des comptes. */
    public function child(Request $request): JsonResponse
    {
        $child = $this->childSession($request);
        abort_if($child === null, 403);

        $query = $this->visibleContents($request);
        if (AppSetting::get('shorts_only_feed')) {
            $query->shorts();
        }
        $items = $this->varied($query, 'child_profile_id', $child->id, $request->integer('seed', random_int(1, 1_000_000)))
            ->limit((int) AppSetting::get('digest_size'))
            ->get();

        return $this->ok([
            'child' => new ChildProfileResource($child),
            'limit_reached' => $child->usedMinutesToday() >= $child->daily_limit_min,
            'items' => ContentResource::collection($items),
        ]);
    }

    /**
     * Ordre varié : d'abord les vidéos jamais vues, puis celles vues le moins récemment,
     * mélangées aléatoirement (graine fournie par l'application à chaque ouverture du flux).
     *
     * @param  Builder<Content>  $query
     * @return Builder<Content>
     */
    private function varied(Builder $query, string $viewerColumn, int $viewerId, int $seed): Builder
    {
        $lastSeen = ContentView::query()
            ->selectRaw('MAX(viewed_on)')
            ->whereColumn('content_views.content_id', 'contents.id')
            ->where($viewerColumn, $viewerId);

        return $query
            ->orderByRaw('('.$lastSeen->toSql().') IS NOT NULL', $lastSeen->getBindings())
            ->orderBy($lastSeen)
            ->inRandomOrder((string) $seed);
    }
}
