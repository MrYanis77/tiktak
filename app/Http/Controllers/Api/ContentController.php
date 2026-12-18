<?php

namespace App\Http\Controllers\Api;

use App\Enums\ContentFormat;
use App\Enums\ReportReason;
use App\Http\Resources\ContentResource;
use App\Http\Resources\PublicUserResource;
use App\Models\AppSetting;
use App\Models\Comment;
use App\Models\Content;
use App\Models\ContentView;
use App\Models\QuizAttempt;
use App\Models\Report;
use App\Services\Notifier;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Fiche contenu et actions associées : 07, 10, 27, 36, 39, 40. */
class ContentController extends ApiController
{
    /** 07 · Fiche contenu (lecteur, sources citées, recommandations) */
    public function show(Request $request, string $content): JsonResponse
    {
        $item = $this->findVisible($request, $content);

        $recommended = $this->visibleContents($request)
            ->whereKeyNot($item->id)
            ->where('theme_id', $item->theme_id)
            ->latest('published_at')->limit(4)->get();

        // Quota de vidéos du jour atteint : une nouvelle vidéo ne se lit plus (celles déjà vues restent accessibles).
        $quotaReached = false;
        if (! $this->childSession($request) && $item->format === ContentFormat::Video) {
            $user = $this->user($request);
            $quotaReached = $user->videosSeenToday() >= $user->daily_video_quota
                && ! ContentView::where('user_id', $user->id)->where('content_id', $item->id)->whereDate('viewed_on', today())->exists();
        }

        return $this->ok([
            ...(new ContentResource($item))->resolve($request),
            'recommended' => ContentResource::collection($recommended),
            'comments_enabled' => $item->comments_enabled && (bool) AppSetting::get('comments_enabled') && ! $this->childSession($request),
            'quota_reached' => $quotaReached,
        ]);
    }

    /** 05 / 07 · J'aime */
    public function like(Request $request, string $content): JsonResponse
    {
        return $this->toggle($request, $content, 'likers', 'likes_count', true);
    }

    /** Retire le « j’aime ». */
    public function unlike(Request $request, string $content): JsonResponse
    {
        return $this->toggle($request, $content, 'likers', 'likes_count', false);
    }

    /** 05 / 07 · Sauvegarder */
    public function save(Request $request, string $content): JsonResponse
    {
        return $this->toggle($request, $content, 'savers', 'saves_count', true);
    }

    /** 12 · Retirer des sauvegardes */
    public function unsave(Request $request, string $content): JsonResponse
    {
        return $this->toggle($request, $content, 'savers', 'saves_count', false);
    }

    /** 27 · Partage par lien */
    public function shareLink(Request $request, string $content): JsonResponse
    {
        $item = $this->findVisible($request, $content);
        $item->increment('shares_count');

        return $this->ok([
            'url' => rtrim((string) config('app.url'), '/')."/c/{$item->slug}",
            'app_url' => rtrim((string) config('app.mobile_url'), '/')."/flux/contenu?id={$item->slug}",
            'title' => $item->title,
        ]);
    }

    /** Progression de lecture : historique, temps d'écran, compteur de vues. */
    public function progress(Request $request, string $content): JsonResponse
    {
        $data = $request->validate([
            'seconds' => ['required', 'integer', 'min:1', 'max:600'],   // secondes regardées depuis le dernier envoi
            'completed' => ['sometimes', 'boolean'],
        ]);
        $item = $this->findVisible($request, $content);
        $child = $this->childSession($request);

        $key = $child ? ['child_profile_id' => $child->id] : ['user_id' => $this->user($request)->id];
        // Recherche par jour (whereDate) : la colonne date peut contenir une heure selon le moteur SQL,
        // une simple égalité ne retrouvait pas la vue et tentait d'en créer une deuxième.
        $view = ContentView::where($key)->where('content_id', $item->id)->whereDate('viewed_on', today())->first()
            ?? ContentView::create($key + ['content_id' => $item->id, 'viewed_on' => today()->toDateString()]);

        if ($view->wasRecentlyCreated) {
            $item->increment('views_count');
        }
        $view->watched_seconds = min($view->watched_seconds + $data['seconds'], max($item->duration_seconds, 1) * 3);
        $view->completed = $view->completed || ($data['completed'] ?? false);
        $view->save();

        if (! $child) {
            $this->user($request)->touchStreak();
        }

        $used = $child
            ? $child->usedMinutesToday()
            : (int) ceil(ContentView::where('user_id', $this->user($request)->id)->whereDate('viewed_on', today())->sum('watched_seconds') / 60);
        $limit = $child ? $child->daily_limit_min : $this->user($request)->daily_limit_min;

        // Vue comptée une fois par jour et par spectateur, dès le premier envoi (3 s de lecture) :
        // l'application met aussitôt à jour le compteur affiché.
        return $this->ok(['used_min' => $used, 'limit_min' => $limit, 'limit_reached' => $used >= $limit, 'views' => $item->views_count]);
    }

    /** 10 · Quiz express (sans les bonnes réponses) */
    public function quiz(Request $request, string $content): JsonResponse
    {
        $item = $this->findVisible($request, $content);
        $quiz = $item->quiz()->where('is_active', true)->with('questions')->first();
        abort_if($quiz === null || $quiz->questions->isEmpty(), 404, 'Pas de quiz pour ce contenu.');

        $attempt = $this->attemptFor($request, $quiz->id);

        return $this->ok([
            'content' => ['id' => $item->slug, 'title' => $item->title, 'theme' => $item->theme?->slug],
            'title' => $quiz->title,
            'points' => $quiz->points,
            'already_answered' => $attempt !== null,
            'questions' => $quiz->questions->map(fn ($q) => [
                'id' => $q->id,
                'question' => $q->question,
                'options' => $q->options,
                // La correction n'est révélée qu'après une première réponse.
                'correct_option' => $attempt ? $q->correct_option : null,
                'explanation' => $attempt ? $q->explanation : null,
                'source' => $attempt ? $q->source : null,
            ]),
        ]);
    }

    /**
     * 10 · Réponses au quiz. Les points ne sont gagnés qu'à la première tentative.
     * Corps : { answers: [index de la réponse choisie pour chaque question, dans l'ordre] }
     */
    public function answerQuiz(Request $request, string $content): JsonResponse
    {
        $item = $this->findVisible($request, $content);
        $quiz = $item->quiz()->where('is_active', true)->with('questions')->firstOrFail();
        $count = $quiz->questions->count();

        $data = $request->validate([
            'answers' => ['required', 'array', "size:{$count}"],
            'answers.*' => ['required', 'integer', 'min:0', 'max:3'],
        ]);

        $results = $quiz->questions->values()->map(fn ($q, $i) => [
            'question_id' => $q->id,
            'answer' => (int) $data['answers'][$i],
            'correct' => (int) $data['answers'][$i] === $q->correct_option,
            'correct_option' => $q->correct_option,
            'explanation' => $q->explanation,
            'source' => $q->source,
        ]);
        $score = $results->where('correct', true)->count();
        $child = $this->childSession($request);
        $existing = $this->attemptFor($request, $quiz->id);

        $points = 0;
        if (! $existing) {
            $points = (int) round($quiz->points * $score / max($count, 1));
            try {
                DB::transaction(function () use ($quiz, $child, $request, $data, $score, $count, $points) {
                    QuizAttempt::create([
                        'quiz_id' => $quiz->id,
                        'user_id' => $child ? null : $this->user($request)->id,
                        'child_profile_id' => $child?->id,
                        'answers' => $data['answers'],
                        'score' => $score,
                        'total' => $count,
                        'points_awarded' => $points,
                    ]);
                    $child ? $child->increment('points', $points) : $this->user($request)->increment('points', $points);
                });
            } catch (QueryException) {
                $points = 0; // double envoi simultané : la contrainte d'unicité a joué
            }
        }

        return $this->ok([
            'score' => $score,
            'total' => $count,
            'points_awarded' => $points,
            'first_attempt' => ! $existing,
            'results' => $results,
        ]);
    }

    /** 36 → 40 · Signaler un contenu */
    public function report(Request $request, string $content): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', Rule::enum(ReportReason::class)->except([ReportReason::Playback])],
            'details' => ['nullable', 'string', 'max:1000'],
        ]);

        return $this->storeReport($request, $content, 'report', $data['reason'], $data['details'] ?? null);
    }

    /** 39 · Erreur de lecture vidéo */
    public function playbackError(Request $request, string $content): JsonResponse
    {
        $data = $request->validate(['details' => ['nullable', 'string', 'max:500']]);

        return $this->storeReport($request, $content, 'playback', ReportReason::Playback->value, $data['details'] ?? null);
    }

    /** Commentaires visibles d'un contenu. */
    public function comments(Request $request, string $content): JsonResponse
    {
        $item = $this->findVisible($request, $content);
        $page = $item->comments()->where('is_hidden', false)->whereNull('parent_id')
            ->with(['user', 'replies' => fn ($q) => $q->where('is_hidden', false)->with('user')->oldest()])
            ->latest()->paginate(20);

        return response()->json([
            'data' => collect($page->items())->map(fn (Comment $c) => $this->commentPayload($request, $c)),
            'meta' => ['page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    /** Publie un commentaire (ou une réponse) sur un contenu. */
    public function storeComment(Request $request, string $content): JsonResponse
    {
        $item = $this->findVisible($request, $content);
        abort_unless($item->comments_enabled && AppSetting::get('comments_enabled'), 403, 'Commentaires désactivés sur ce contenu.');

        $data = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:500'],
            'parent_id' => ['nullable', 'integer', Rule::exists('comments', 'id')->where('content_id', $item->id)->whereNull('parent_id')],
        ]);

        $comment = new Comment(['body' => strip_tags($data['body']), 'parent_id' => $data['parent_id'] ?? null]);
        $comment->user()->associate($this->user($request));
        $item->comments()->save($comment);
        $item->increment('comments_count');
        app(Notifier::class)->newComment($comment->setRelation('content', $item));

        return $this->ok($this->commentPayload($request, $comment->load('user')), 201);
    }

    /** Supprime son propre commentaire. */
    public function destroyComment(Request $request, Comment $comment): JsonResponse
    {
        abort_unless($comment->user_id === $this->user($request)->id, 403);
        $comment->content()->decrement('comments_count');
        $comment->delete();

        return $this->message('Commentaire supprimé.');
    }

    /** Signale un commentaire à la modération. */
    public function reportComment(Request $request, Comment $comment): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', Rule::enum(ReportReason::class)->except([ReportReason::Playback])],
            'details' => ['nullable', 'string', 'max:1000'],
        ]);
        $report = new Report(['type' => 'report', 'reason' => $data['reason'], 'details' => $data['details'] ?? null, 'reporter_id' => $this->user($request)->id]);
        $comment->reports()->save($report);

        return $this->message('Merci, notre équipe va examiner ce commentaire.', 201);
    }

    /* ---------- Outils ---------- */

    /** Ajoute ou retire un lien (j’aime / sauvegarde) et met à jour le compteur. */
    private function toggle(Request $request, string $slug, string $relation, string $counter, bool $on): JsonResponse
    {
        $item = $this->findVisible($request, $slug);
        $userId = $this->user($request)->id;

        $changed = $on
            ? count($item->{$relation}()->syncWithoutDetaching([$userId])['attached']) > 0
            : $item->{$relation}()->detach($userId) > 0;

        if ($changed) {
            $on ? $item->increment($counter) : $item->where('id', $item->id)->where($counter, '>', 0)->decrement($counter);
        }

        return $this->ok(['active' => $on, 'count' => (int) Content::whereKey($item->id)->value($counter)]);
    }

    /** Tentative de quiz déjà faite par l’utilisateur ou l’enfant connecté. */
    private function attemptFor(Request $request, int $quizId): ?QuizAttempt
    {
        $child = $this->childSession($request);

        return QuizAttempt::where('quiz_id', $quizId)
            ->where($child ? 'child_profile_id' : 'user_id', $child ? $child->id : $this->user($request)->id)
            ->first();
    }

    /** Enregistre un signalement en évitant les doublons. */
    private function storeReport(Request $request, string $slug, string $type, string $reason, ?string $details): JsonResponse
    {
        $item = $this->findVisible($request, $slug);
        $child = $this->childSession($request);

        $report = new Report([
            'type' => $type,
            'reason' => $reason,
            'details' => $details,
            'reporter_id' => $this->user($request)->id,
            'child_profile_id' => $child?->id,
        ]);
        $item->reports()->save($report);

        // 40 · Un parent peut bloquer directement le contenu signalé par son enfant.
        if ($child && $type === 'report') {
            $child->contentRules()->syncWithoutDetaching([$item->id => ['rule' => 'blocked']]);
        }

        return $this->ok(['id' => $report->id, 'message' => 'Merci, notre équipe va examiner ce signalement.'], 201);
    }

    /** @return array<string, mixed> */
    private function commentPayload(Request $request, Comment $comment): array
    {
        return [
            'id' => $comment->id,
            'body' => $comment->body,
            'user' => new PublicUserResource($comment->user),
            'mine' => $comment->user_id === $this->user($request)->id,
            'created_at' => $comment->created_at?->toIso8601String(),
            'replies' => $comment->relationLoaded('replies')
                ? $comment->replies->map(fn (Comment $r) => $this->commentPayload($request, $r))
                : [],
        ];
    }
}
