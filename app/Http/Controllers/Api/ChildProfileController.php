<?php

namespace App\Http\Controllers\Api;

use App\Http\Resources\ChildProfileResource;
use App\Http\Resources\ContentResource;
use App\Models\ChildProfile;
use App\Models\Content;
use App\Models\ContentView;
use App\Models\Theme;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Profils enfants (sans compte) : 15, 28–35.
 * Gestion réservée au majeur propriétaire ; la session enfant (jeton « child:{id} »)
 * ne donne accès qu'au flux enfant et se ferme avec le code de sortie.
 */
class ChildProfileController extends ApiController
{
    private const MAX_CODE_ATTEMPTS = 5;

    private const LOCK_MINUTES = 5;

    /** 15 · Profils enfants */
    public function index(Request $request): JsonResponse
    {
        $this->ensureAdult($request);

        return $this->ok(ChildProfileResource::collection($this->user($request)->children()->with('themes')->get()));
    }

    /** 28 + 29 · Créer un profil enfant avec son code de sortie */
    public function store(Request $request): JsonResponse
    {
        $this->ensureAdult($request);
        abort_if($this->user($request)->children()->count() >= 6, 422, 'Six profils enfants maximum par compte.');

        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:40'],
            'age' => ['required', 'integer', 'min:1', 'max:12'],
            'daily_limit_min' => ['nullable', 'integer', 'min:5', 'max:240'],
            'exit_code' => ['required', 'digits:4', 'confirmed'],
            'themes' => ['nullable', 'array'],
            'themes.*' => ['string', Rule::exists('themes', 'slug')->where('is_active', true)],
        ], ['age.max' => 'Les profils enfants sont réservés aux moins de 13 ans.']);

        $child = DB::transaction(function () use ($request, $data) {
            $child = new ChildProfile([
                'name' => strip_tags($data['name']),
                'age' => $data['age'],
                'daily_limit_min' => $data['daily_limit_min'] ?? 45,
            ]);
            $child->exit_code = $data['exit_code'];
            $this->user($request)->children()->save($child);
            $child->themes()->sync(Theme::whereIn('slug', $data['themes'] ?? ['sciences', 'nature'])->pluck('id'));

            return $child;
        });

        return $this->ok(new ChildProfileResource($child->load('themes')), 201);
    }

    /** 30 / 31 · Réglages et sélection d'un enfant */
    public function show(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);

        return $this->ok(new ChildProfileResource($child->load(['themes', 'allowedContents', 'blockedContents'])));
    }

    /** 30 · Enregistrer la sélection (thèmes, vidéos autorisées / bloquées, limite quotidienne) */
    public function update(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:1', 'max:40'],
            'age' => ['sometimes', 'integer', 'min:1', 'max:12'],
            'daily_limit_min' => ['sometimes', 'integer', 'min:5', 'max:240'],
            'themes' => ['sometimes', 'array'],
            'themes.*' => ['string', Rule::exists('themes', 'slug')],
            'allowed_contents' => ['sometimes', 'array'],
            'allowed_contents.*' => ['string', Rule::exists('contents', 'slug')->where('audience', 'all')->where('status', 'published')],
            'blocked_contents' => ['sometimes', 'array'],
            'blocked_contents.*' => ['string', Rule::exists('contents', 'slug')],
        ]);

        DB::transaction(function () use ($child, $data) {
            $child->fill(collect($data)->only(['name', 'age', 'daily_limit_min'])->all())->save();
            if (isset($data['themes'])) {
                $child->themes()->sync(Theme::whereIn('slug', $data['themes'])->pluck('id'));
            }
            if (isset($data['allowed_contents']) || isset($data['blocked_contents'])) {
                $rules = [];
                $allowed = $data['allowed_contents'] ?? $child->allowedContents()->pluck('slug')->all();
                $blocked = $data['blocked_contents'] ?? $child->blockedContents()->pluck('slug')->all();
                foreach (Content::whereIn('slug', $allowed)->pluck('id') as $id) {
                    $rules[$id] = ['rule' => 'allowed'];
                }
                foreach (Content::whereIn('slug', $blocked)->pluck('id') as $id) {
                    $rules[$id] = ['rule' => 'blocked'];
                }
                $child->contentRules()->sync($rules);
            }
        });

        return $this->show($request, $child->refresh());
    }

    /** Supprime un profil enfant (mot de passe du parent exigé). */
    public function destroy(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $data = $request->validate(['password' => ['required', 'string']]);
        $this->checkParentPassword($request, $data['password']);
        $this->revokeSessions($request, $child);
        $child->delete();

        return $this->message('Profil enfant supprimé.');
    }

    /** 29 · Définir / réinitialiser le code de sortie (mot de passe du majeur requis s'il existe déjà) */
    public function setExitCode(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $data = $request->validate([
            'exit_code' => ['required', 'digits:4', 'confirmed'],
            'password' => [$child->exit_code ? 'required' : 'nullable', 'string'],
        ]);
        if ($child->exit_code) {
            $this->checkParentPassword($request, (string) $data['password']);
        }

        $child->exit_code = $data['exit_code'];
        $child->failed_code_attempts = 0;
        $child->code_locked_until = null;
        $child->save();

        return $this->message('Code de sortie enregistré.');
    }

    /** 33 · Vérifier le code (accès aux réglages parentaux depuis l'appareil) */
    public function verifyExitCode(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $data = $request->validate(['code' => ['required', 'digits:4']]);

        return $this->ok(['valid' => $this->checkCode($child, $data['code'])]);
    }

    /**
     * 31 · Ouvrir le profil enfant : jeton limité au flux enfant (30 jours).
     * À l'expiration, l'application revient à l'écran de connexion (mot de passe du parent requis).
     */
    public function startSession(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        abort_if($child->exit_code === null, 422, 'Définis d’abord un code de sortie.');

        $token = $this->user($request)->createToken("child-session:{$child->id}", ["child:{$child->id}"], now()->addDays(30));

        return $this->ok([
            'token' => $token->plainTextToken,
            'expires_at' => $token->accessToken->expires_at?->toIso8601String(),
            'child' => new ChildProfileResource($child->load('themes')),
        ], 201);
    }

    /** Session enfant en cours (jeton enfant). */
    public function currentSession(Request $request): JsonResponse
    {
        $child = $this->childSession($request);

        return $this->ok([
            'child' => new ChildProfileResource($child->load('themes')),
            'limit_reached' => $child->usedMinutesToday() >= $child->daily_limit_min,
        ]);
    }

    /** 33 · Quitter le profil enfant avec le code du parent (jeton enfant révoqué). */
    public function endSession(Request $request): JsonResponse
    {
        $child = $this->childSession($request);
        $data = $request->validate(['code' => ['required', 'digits:4']]);

        if (! $this->checkCode($child, $data['code'])) {
            throw ValidationException::withMessages(['code' => $child->code_locked_until?->isFuture()
                ? 'Trop d’essais. Réessaie dans quelques minutes.'
                : 'Code incorrect. Le profil enfant reste ouvert.']);
        }

        $this->user($request)->currentAccessToken()->delete();

        return $this->message('Retour au profil du parent.');
    }

    /** 34 · Bilan enfant (7 derniers jours) */
    public function report(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $since = today()->subDays(6);
        $views = ContentView::where('child_profile_id', $child->id)->whereDate('viewed_on', '>=', $since);
        $minutes = (int) ceil((clone $views)->sum('watched_seconds') / 60);

        return $this->ok([
            'child' => new ChildProfileResource($child->load('themes')),
            'week' => [
                'contents' => (clone $views)->distinct('content_id')->count('content_id'),
                'minutes' => $minutes,
                'screen_time' => intdiv($minutes, 60) > 0 ? sprintf('%d h %02d', intdiv($minutes, 60), $minutes % 60) : "{$minutes} min",
                'quizzes' => $child->quizAttempts()->whereDate('created_at', '>=', $since)->count(),
                'points' => (int) $child->quizAttempts()->whereDate('created_at', '>=', $since)->sum('points_awarded'),
            ],
            'days' => collect(range(6, 0))->map(fn ($d) => [
                'date' => today()->subDays($d)->toDateString(),
                'minutes' => (int) ceil(ContentView::where('child_profile_id', $child->id)->whereDate('viewed_on', today()->subDays($d))->sum('watched_seconds') / 60),
            ]),
        ]);
    }

    /** 35 · Historique enfant (aujourd'hui par défaut, ?days=7) */
    public function history(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $days = (int) ($request->validate(['days' => ['nullable', 'integer', 'min:1', 'max:30']])['days'] ?? 1);

        $views = ContentView::where('child_profile_id', $child->id)
            ->whereDate('viewed_on', '>=', today()->subDays($days - 1))
            ->with('content.source', 'content.theme')->latest('updated_at')->get();

        return $this->ok($views->filter->content->map(fn (ContentView $v) => [
            'content' => new ContentResource($v->content),
            'minutes' => (int) ceil($v->watched_seconds / 60),
            'date' => $v->viewed_on->toDateString(),
            'blocked' => $child->blockedContents()->whereKey($v->content_id)->exists(),
        ])->values());
    }

    /** 35 / 40 · Bloquer un contenu pour cet enfant */
    public function blockContent(Request $request, ChildProfile $child): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $data = $request->validate(['content' => ['required', 'string', Rule::exists('contents', 'slug')]]);
        $id = Content::where('slug', $data['content'])->value('id');
        $child->contentRules()->syncWithoutDetaching([$id => ['rule' => 'blocked']]);

        return $this->message('Contenu bloqué pour '.$child->name.'.');
    }

    /** Retire un contenu de la liste bloquée de l’enfant. */
    public function unblockContent(Request $request, ChildProfile $child, string $content): JsonResponse
    {
        $this->authorizeChild($request, $child);
        $id = Content::where('slug', $content)->firstOrFail()->id;
        $child->contentRules()->wherePivot('rule', 'blocked')->detach($id);

        return $this->message('Contenu débloqué.');
    }

    /* ---------- Outils ---------- */

    /** Seul un compte adulte peut gérer des profils enfants. */
    private function ensureAdult(Request $request): void
    {
        abort_unless($this->user($request)->role->value === 'adult', 403, 'Seul un compte majeur peut gérer des profils enfants.');
    }

    /** Vérifie que le profil enfant appartient bien au parent connecté. */
    private function authorizeChild(Request $request, ChildProfile $child): void
    {
        $this->ensureAdult($request);
        // 404 plutôt que 403 : ne pas révéler l'existence des profils d'autres familles.
        abort_unless($child->parent_id === $this->user($request)->id, 404);
    }

    /** Vérifie le mot de passe du parent avant une action sensible. */
    private function checkParentPassword(Request $request, string $password): void
    {
        if (! Hash::check($password, $this->user($request)->password)) {
            throw ValidationException::withMessages(['password' => 'Mot de passe incorrect.']);
        }
    }

    /** Vérifie le code avec verrouillage temporaire après plusieurs échecs (force brute sur 10 000 codes). */
    private function checkCode(ChildProfile $child, string $code): bool
    {
        if ($child->code_locked_until?->isFuture()) {
            return false;
        }
        if ($child->exit_code && Hash::check($code, $child->exit_code)) {
            $child->forceFill(['failed_code_attempts' => 0, 'code_locked_until' => null])->save();

            return true;
        }

        $attempts = $child->failed_code_attempts + 1;
        $child->forceFill([
            'failed_code_attempts' => $attempts >= self::MAX_CODE_ATTEMPTS ? 0 : $attempts,
            'code_locked_until' => $attempts >= self::MAX_CODE_ATTEMPTS ? now()->addMinutes(self::LOCK_MINUTES) : null,
        ])->save();

        return false;
    }

    /** Ferme les sessions ouvertes sur ce profil enfant. */
    private function revokeSessions(Request $request, ChildProfile $child): void
    {
        $this->user($request)->tokens()->where('name', "child-session:{$child->id}")->delete();
    }
}
