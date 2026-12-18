<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * 26 · Classement des familles (points du compte + points de ses profils enfants),
 * 44 · Retrait du classement. Les prénoms des enfants n'apparaissent jamais.
 */
class LeaderboardController extends ApiController
{
    /** Classement par points des utilisateurs qui l’ont accepté. */
    public function index(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $ranking = self::rankedQuery()->limit(50)->get();

        return $this->ok([
            'opted_in' => $user->leaderboard_opt_in,
            'family' => self::familyRank($user),
            'ranking' => $ranking->values()->map(fn (User $u, int $i) => [
                'rank' => $i + 1,
                'family' => $u->pseudo,
                'points' => (int) $u->family_points,
                'is_me' => $u->id === $user->id,
            ]),
        ]);
    }

    /** 44 · Rejoindre à nouveau le classement */
    public function join(Request $request): JsonResponse
    {
        $this->user($request)->update(['leaderboard_opt_in' => true]);

        return $this->index($request);
    }

    /** 26 → 44 · Me retirer du classement */
    public function leave(Request $request): JsonResponse
    {
        $this->user($request)->update(['leaderboard_opt_in' => false]);

        return $this->message('Tu n’apparais plus dans le classement.');
    }

    /** @return Builder<User> */
    public static function rankedQuery(): Builder
    {
        return User::query()
            ->whereIn('role', ['adult', 'teen'])
            ->where('status', 'active')
            ->where('leaderboard_opt_in', true)
            ->select('users.id', 'users.pseudo')
            ->selectRaw('users.points + COALESCE((SELECT SUM(cp.points) FROM child_profiles cp WHERE cp.parent_id = users.id), 0) AS family_points')
            ->orderByDesc('family_points')
            ->orderBy('users.id');
    }

    /** @return array{points: int, rank: int|null, adult_points: int, children_points: int} */
    public static function familyRank(User $user): array
    {
        $children = (int) $user->children()->sum('points');
        $total = $user->points + $children;
        $rank = null;

        if ($user->leaderboard_opt_in) {
            $rank = 1 + User::query()->fromSub(self::rankedQuery(), 'r')
                ->where(fn ($q) => $q->where('family_points', '>', $total)->orWhere(fn ($q) => $q->where('family_points', $total)->where('id', '<', $user->id)))
                ->count();
        }

        return ['points' => $total, 'rank' => $rank, 'adult_points' => $user->points, 'children_points' => $children];
    }
}
