<?php

namespace App\Http\Controllers\Api;

use App\Enums\ContentStatus;
use App\Http\Resources\ChildProfileResource;
use App\Http\Resources\ContentResource;
use App\Http\Resources\MeResource;
use App\Models\Comment;
use App\Models\Content;
use App\Models\ContentView;
use App\Models\Message;
use App\Models\Report;
use App\Models\Theme;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/** Onglet Profil : 11, 12, 13, 16, 37, 38, 41, 45. */
class ProfileController extends ApiController
{
    /** 11 · Profil & statistiques */
    public function show(Request $request): JsonResponse
    {
        $user = $this->user($request)->load('themes');
        $user->loadCount(['followers', 'following']);
        $weekStart = today()->subDays(6);

        $weekViews = ContentView::where('user_id', $user->id)->whereDate('viewed_on', '>=', $weekStart);
        $byTheme = ContentView::query()
            ->join('contents', 'contents.id', '=', 'content_views.content_id')
            ->join('themes', 'themes.id', '=', 'contents.theme_id')
            ->where('content_views.user_id', $user->id)
            ->whereDate('content_views.viewed_on', '>=', today()->subDays(29))
            ->groupBy('themes.slug')
            ->select('themes.slug', DB::raw('SUM(content_views.watched_seconds) as seconds'))
            ->pluck('seconds', 'slug');
        $total = max(1, (int) $byTheme->sum());

        return $this->ok([
            ...(new MeResource($user))->resolve($request),
            'followers_count' => $user->followers_count,
            // « Admin » (équipe Tik Tak) compte comme un abonnement.
            'following_count' => $user->following_count + ($user->follows_team ? 1 : 0),
            'likes_received' => (int) $user->contents()->sum('likes_count'),
            'likes_given' => $user->likedContents()->count(),
            'videos_today' => $user->videosSeenToday(),
            'contents_count' => $user->contents()->count(),
            'children' => $user->role->value === 'adult' ? ChildProfileResource::collection($user->children()->get()) : [],
            'screen_time' => $this->screenTimeData($request),
            'weekly' => [
                'contents' => (clone $weekViews)->distinct('content_id')->count('content_id'),
                'quizzes' => $user->quizAttempts()->whereDate('created_at', '>=', $weekStart)->count(),
                'total_minutes' => (int) ceil((clone $weekViews)->sum('watched_seconds') / 60),
                'points' => (int) $user->quizAttempts()->whereDate('created_at', '>=', $weekStart)->sum('points_awarded'),
            ],
            'time_by_theme' => $byTheme->map(fn ($s, $slug) => ['theme' => $slug, 'share' => (int) round($s * 100 / $total)])->values(),
            'leaderboard' => LeaderboardController::familyRank($user),
        ]);
    }

    /** Modifier le profil (pseudonyme, nom, bio, photo). multipart pour la photo. */
    public function update(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $data = $request->validate([
            'pseudo' => ['sometimes', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('users', 'pseudo')->ignore($user->id)],
            'name' => ['sometimes', 'nullable', 'string', 'max:100'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:160'],
            'avatar' => ['sometimes', 'nullable', 'image', 'max:4096', 'dimensions:max_width=4000,max_height=4000'],
        ]);

        // Mineurs : pseudonyme public sans photo (maquette, écran 43).
        if ($request->hasFile('avatar')) {
            abort_if($user->role->value === 'teen', 403, 'Les profils mineurs n’affichent pas de photo.');
            if ($user->avatar_path) {
                Storage::disk('public')->delete($user->avatar_path);
            }
            $user->avatar_path = $request->file('avatar')->store('avatars', 'public');
        }

        $user->fill(collect($data)->except('avatar')->all())->save();

        return $this->ok(new MeResource($user->load('themes')));
    }

    /** Changer de mot de passe (déconnecte les autres appareils). */
    public function updatePassword(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', 'max:255', PasswordRule::defaults()],
        ]);
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Mot de passe actuel incorrect.']);
        }
        $user->password = $data['password'];
        $user->save();
        $user->tokens()->whereKeyNot($user->currentAccessToken()->getKey())->delete();

        return $this->message('Mot de passe modifié.');
    }

    /** 11 · Historique des sujets terminés */
    public function history(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $ids = ContentView::where('user_id', $user->id)->latest('updated_at')->limit(100)->pluck('content_id')->unique()->values();
        $items = $this->visibleContents($request)->whereIn('contents.id', $ids)->get()
            ->sortBy(fn ($c) => $ids->search($c->id))->values();

        return $this->ok(ContentResource::collection($items));
    }

    /** Mes signalements (contenus, commentaires, comptes) et leur statut de traitement. */
    public function reports(Request $request): JsonResponse
    {
        $reports = Report::query()
            ->where('reporter_id', $this->user($request)->id)
            ->whereNull('child_profile_id')
            ->where('type', 'report')
            ->with('reportable')
            ->latest()
            ->limit(100)
            ->get();

        return $this->ok($reports->map(function (Report $r) {
            $target = $r->reportable;
            [$kind, $title, $contentId] = match (true) {
                $target instanceof Content => ['contenu', $target->title, $target->status === ContentStatus::Published ? $target->slug : null],
                $target instanceof Comment => ['commentaire', Str::limit($target->body, 80), null],
                $target instanceof Message => ['message', Str::limit($target->body, 80), null],
                $target instanceof User => ['compte', '@'.$target->pseudo, null],
                default => ['élément', 'Élément supprimé', null],
            };

            return [
                'id' => $r->id,
                'kind' => $kind,
                'title' => $title,
                'content_id' => $contentId,
                'reason' => $r->reason->label(),
                'status' => $r->status->value,
                'status_label' => $r->status->label(),
                'resolution_note' => $r->resolution_note,
                'created_at' => $r->created_at?->toIso8601String(),
                'handled_at' => $r->handled_at?->toIso8601String(),
            ];
        })->values());
    }

    /** 12 · Mes sauvegardes */
    public function saved(Request $request): JsonResponse
    {
        return $this->pivotList($request, 'content_saves');
    }

    /** Vidéos aimées */
    public function liked(Request $request): JsonResponse
    {
        return $this->pivotList($request, 'content_likes');
    }

    /** 13 · Paramètres */
    public function settings(Request $request): JsonResponse
    {
        $user = $this->user($request)->load('themes');

        return $this->ok([
            'appearance' => $user->appearance,
            'themes' => $user->themes->pluck('slug'),
            'daily_limit_min' => $user->daily_limit_min,
            'reminder_before_min' => $user->reminder_before_min,
            'daily_video_quota' => $user->daily_video_quota,
            'max_video_quota' => $user->maxVideoQuota(),
            'videos_today' => $user->videosSeenToday(),
            'leaderboard_opt_in' => $user->leaderboard_opt_in,
            'allow_messages' => $user->allow_messages,
        ]);
    }

    /** Met à jour les réglages du profil (apparence, rappel, classement…). */
    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'appearance' => ['sometimes', Rule::in(['clair', 'sombre', 'system'])],
            'daily_limit_min' => ['sometimes', 'integer', 'min:5', 'max:600'],
            'reminder_before_min' => ['sometimes', 'integer', 'min:0', 'max:60'],
            'daily_video_quota' => ['sometimes', 'integer', 'min:3', 'max:'.$this->user($request)->maxVideoQuota()],
            'leaderboard_opt_in' => ['sometimes', 'boolean'],
            'allow_messages' => ['sometimes', 'boolean'],
        ]);
        $this->user($request)->fill($data)->save();

        return $this->settings($request);
    }

    /** 04 / 13 · Personnaliser mes thèmes */
    public function updateThemes(Request $request): JsonResponse
    {
        $data = $request->validate([
            'themes' => ['required', 'array', 'min:1'],
            'themes.*' => ['string', Rule::exists('themes', 'slug')->where('is_active', true)],
        ]);
        $this->user($request)->themes()->sync(Theme::whereIn('slug', $data['themes'])->pluck('id'));

        return $this->settings($request);
    }

    /** 06 / 16 · Temps d'écran */
    public function screenTime(Request $request): JsonResponse
    {
        return $this->ok($this->screenTimeData($request));
    }

    /** 37 → 41 · Exporter mes données (RGPD) : ?format=json|csv, téléchargement immédiat. */
    public function export(Request $request): Response
    {
        $request->validate(['format' => ['nullable', 'in:json,csv']]);
        $user = $this->user($request)->load(['themes', 'children.themes']);

        $data = [
            'compte' => collect($user->toArray())->except(['themes', 'children'])->all(),
            'themes' => $user->themes->pluck('label'),
            'profils_enfants' => $user->children->map->only(['name', 'age', 'daily_limit_min', 'points']),
            'creations' => $user->contents()->get(['slug', 'title', 'status', 'created_at']),
            'historique' => ContentView::where('user_id', $user->id)->with('content:id,title')->get()
                ->map(fn ($v) => ['date' => $v->viewed_on->toDateString(), 'contenu' => $v->content?->title, 'secondes' => $v->watched_seconds]),
            'sauvegardes' => $user->savedContents()->pluck('title'),
            'jaime' => $user->likedContents()->pluck('title'),
            'quiz' => $user->quizAttempts()->with('quiz.content:id,title')->get()
                ->map(fn ($a) => ['contenu' => $a->quiz?->content?->title, 'score' => "{$a->score}/{$a->total}", 'points' => $a->points_awarded, 'date' => $a->created_at?->toDateTimeString()]),
            'commentaires' => $user->comments()->get(['body', 'created_at']),
            'exporte_le' => now()->toIso8601String(),
        ];

        $name = 'tiktak-export-'.Str::slug($user->pseudo).'-'.now()->format('Ymd');

        if ($request->query('format') === 'csv') {
            return response()->streamDownload(function () use ($data) {
                $out = fopen('php://output', 'w');
                fwrite($out, "\xEF\xBB\xBF");
                fputcsv($out, ['section', 'champ', 'valeur'], ';');
                foreach ($data as $section => $value) {
                    foreach (collect($value)->toArray() as $key => $row) {
                        fputcsv($out, [$section, (string) $key, is_scalar($row) || $row === null ? (string) $row : json_encode($row, JSON_UNESCAPED_UNICODE)], ';');
                    }
                }
                fclose($out);
            }, "{$name}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
        }

        return response()->json($data, 200, ['Content-Disposition' => "attachment; filename=\"{$name}.json\""], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    }

    /** 38 → 45 · Supprimer mon compte (mot de passe requis). Tout est effacé en cascade. */
    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate(['password' => ['required', 'string']]);
        $user = $this->user($request);
        if (! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['password' => 'Mot de passe incorrect.']);
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            // Les vidéos importées sont supprimées du disque par Content::deleting.
            $user->contents()->get()->each->delete();
            if ($user->avatar_path) {
                Storage::disk('public')->delete($user->avatar_path);
            }
            $user->delete();
        });

        return $this->message('Ton compte et tes données ont été supprimés.');
    }

    /** @return array<string, int> */
    private function screenTimeData(Request $request): array
    {
        $user = $this->user($request);

        return [
            'used_min' => (int) ceil(ContentView::where('user_id', $user->id)->whereDate('viewed_on', today())->sum('watched_seconds') / 60),
            'limit_min' => $user->daily_limit_min,
            'reminder_before_min' => $user->reminder_before_min,
        ];
    }

    /** Liste des contenus aimés ou sauvegardés par l’utilisateur. */
    private function pivotList(Request $request, string $table): JsonResponse
    {
        $userId = $this->user($request)->id;
        // Sous-requêtes (pas de jointure) pour garder les colonnes is_liked / is_saved.
        $items = $this->visibleContents($request)
            ->whereIn('contents.id', DB::table($table)->where('user_id', $userId)->select('content_id'))
            ->orderByDesc(DB::table($table)->select('created_at')->whereColumn("{$table}.content_id", 'contents.id')->where("{$table}.user_id", $userId)->limit(1))
            ->limit(200)->get();

        return $this->ok(ContentResource::collection($items));
    }
}
