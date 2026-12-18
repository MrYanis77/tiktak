<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ConsentStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\AppSetting;
use App\Models\ChildProfile;
use App\Models\ParentalConsent;
use App\Models\Report;
use App\Models\Theme;
use App\Models\User;
use App\Services\Notifier;
use App\Services\ParentalConsentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Inertia\Inertia;
use Inertia\Response;

/** 21 · Comptes (majeurs, mineurs), profils enfants et accords parentaux. */
class AccountController extends AdminController
{
    /* ---------- Comptes ---------- */

    /** Liste paginée des comptes avec recherche et filtres (rôle, statut). */
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::in(['adult', 'teen'])],
            'status' => ['nullable', Rule::enum(UserStatus::class)],
        ]);

        $page = User::query()->whereIn('role', ['adult', 'teen'])
            ->withCount(['children', 'contents'])
            ->when($this->like($filters['q'] ?? null), fn ($q, $like) => $q->where(fn ($w) => $w->where('pseudo', 'like', $like)->orWhere('email', 'like', $like)->orWhere('name', 'like', $like)))
            ->when($filters['role'] ?? null, fn ($q, $r) => $q->where('role', $r))
            ->when($filters['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->latest()->paginate(25)->withQueryString();

        return Inertia::render('admin/comptes', [
            'users' => $this->paginated($page, fn (User $u) => $this->userRow($u)),
            'filters' => $filters,
            'counts' => [
                'adults' => User::where('role', 'adult')->count(),
                'teens' => User::where('role', 'teen')->count(),
                'children' => ChildProfile::count(),
                'admins' => User::where('role', 'admin')->count(),
                'suspended' => User::where('status', 'suspended')->count(),
            ],
            'themes' => Theme::orderBy('position')->get(['slug', 'label'])->map(fn ($t) => ['id' => $t->slug, 'label' => $t->label]),
        ]);
    }

    /** Fiche détaillée d’un compte : profils enfants, contenus, accords parentaux. */
    public function show(User $user): Response
    {
        abort_if($user->isAdmin(), 404);
        $user->load(['themes', 'children.themes'])->loadCount(['followers', 'following', 'contents', 'comments', 'likedContents', 'savedContents', 'quizAttempts']);

        return Inertia::render('admin/compte', [
            'user' => $this->userRow($user) + [
                'name' => $user->name,
                'birthdate' => $user->birthdate?->format('Y-m-d'),
                'bio' => $user->bio,
                'streak_days' => $user->streak_days,
                'daily_limit_min' => $user->daily_limit_min,
                'daily_video_quota' => $user->daily_video_quota,
                'max_video_quota' => $user->maxVideoQuota(),
                'videos_today' => $user->videosSeenToday(),
                'blocks' => ['blocking' => $user->blockedUsers()->count(), 'blocked_by' => $user->blockedBy()->count()],
                'reports_received' => Report::where('reportable_type', 'user')->where('reportable_id', $user->id)->count(),
                'leaderboard_opt_in' => $user->leaderboard_opt_in,
                'allow_messages' => $user->allow_messages,
                'suspension_reason' => $user->suspension_reason,
                'last_login_at' => $user->last_login_at?->format('d/m/Y H:i'),
                'themes' => $user->themes->pluck('slug'),
                'tokens' => $user->tokens()->count(),
                'counts' => [
                    'followers' => $user->followers_count, 'following' => $user->following_count, 'contents' => $user->contents_count,
                    'comments' => $user->comments_count, 'likes' => $user->liked_contents_count, 'saves' => $user->saved_contents_count,
                    'quizzes' => $user->quiz_attempts_count,
                ],
                'children_list' => $user->children->map(fn (ChildProfile $c) => ['id' => $c->id, 'name' => $c->name, 'age' => $c->age, 'points' => $c->points, 'limit' => $c->daily_limit_min, 'themes' => $c->themes->pluck('label')]),
                'contents_list' => $user->contents()->latest()->limit(20)->get()->map(fn ($c) => ['id' => $c->slug, 'title' => $c->title, 'status' => $c->status->value, 'created_at' => $c->created_at?->format('d/m/Y')]),
                'consents' => $user->parentalConsents()->latest()->get()->map(fn ($c) => ['id' => $c->id, 'parent_email' => $c->parent_email, 'status' => $c->status->label(), 'created_at' => $c->created_at?->format('d/m/Y')]),
            ],
            'themes' => Theme::orderBy('position')->get(['slug', 'label'])->map(fn ($t) => ['id' => $t->slug, 'label' => $t->label]),
        ]);
    }

    /** Crée un compte utilisateur depuis le back-office. */
    public function store(Request $request): RedirectResponse
    {
        $data = $this->userData($request);
        $user = new User(collect($data)->except(['role', 'status', 'points', 'themes', 'daily_video_quota'])->all());
        $user->role = UserRole::from($data['role']);
        $user->setVideoQuota((int) ($data['daily_video_quota'] ?? AppSetting::get('digest_size')));
        $user->status = UserStatus::from($data['status'] ?? 'active');
        $user->points = $data['points'] ?? 0;
        $user->email_verified_at = now();
        $user->save();
        $user->themes()->sync(Theme::whereIn('slug', $data['themes'] ?? [])->pluck('id'));
        $this->log('user.create', $user);

        return redirect()->route('admin.users.show', $user)->with('success', 'Compte créé.');
    }

    /** Modifie les informations d’un compte. */
    public function update(Request $request, User $user): RedirectResponse
    {
        abort_if($user->isAdmin(), 404);
        $data = $this->userData($request, $user);
        $previousQuota = $user->daily_video_quota;

        $user->fill(collect($data)->except(['role', 'status', 'points', 'themes', 'password', 'daily_video_quota'])->all());
        if (! empty($data['password'])) {
            $user->password = $data['password'];
            $user->tokens()->delete();
        }
        $user->role = UserRole::from($data['role']);
        if (isset($data['status'])) {
            $user->status = UserStatus::from($data['status']);
        }
        if (isset($data['points'])) {
            $user->points = $data['points'];
        }
        // Quota : borné au maximum du profil (un passage en « mineur » le ramène à 30 au plus).
        $user->setVideoQuota((int) ($data['daily_video_quota'] ?? $user->daily_video_quota));
        $changes = array_keys($user->getDirty());
        $user->save();
        if (isset($data['themes'])) {
            $sync = $user->themes()->sync(Theme::whereIn('slug', $data['themes'])->pluck('id'));
            if ($sync['attached'] !== [] || $sync['detached'] !== []) {
                $changes[] = 'themes';
            }
        }
        if ($user->status === UserStatus::Suspended) {
            $user->tokens()->delete();
        }
        $this->log('user.update', $user, ['changes' => $changes]);
        $this->notifyProfileChanges($user, $changes, $previousQuota);

        $message = 'Compte enregistré.';
        if ($user->daily_video_quota < $previousQuota && $user->videosSeenToday() >= $user->daily_video_quota) {
            $message .= " Le nouveau quota ({$user->daily_video_quota} vidéos) est déjà atteint aujourd’hui : son Flux est terminé jusqu’à demain, ses vidéos déjà vues restent dans son historique.";
        }

        return $this->done($message);
    }

    /** Suspend un compte (motif obligatoire) et coupe ses sessions. */
    public function suspend(Request $request, User $user): RedirectResponse
    {
        abort_if($user->isAdmin(), 404);
        $data = $request->validate(['reason' => ['required', 'string', 'max:255']]);
        $user->forceFill(['status' => UserStatus::Suspended, 'suspension_reason' => $data['reason']])->save();
        $user->tokens()->delete();
        $this->log('user.suspend', $user, $data);
        app(Notifier::class)->send($user, 'account', 'Ton compte a été suspendu', 'Tu ne peux plus utiliser Tik Tak tant que l’équipe n’a pas réactivé ton compte.', ['type' => 'profile'], $data['reason']);

        return $this->done("{$user->pseudo} est suspendu·e.");
    }

    /** Réactive un compte suspendu. */
    public function reactivate(User $user): RedirectResponse
    {
        abort_if($user->isAdmin(), 404);
        $user->forceFill(['status' => UserStatus::Active, 'suspension_reason' => null])->save();
        $this->log('user.reactivate', $user);
        app(Notifier::class)->send($user, 'account', 'Ton compte est réactivé', 'Tu as de nouveau accès à toutes les fonctionnalités de Tik Tak.', ['type' => 'profile']);

        return $this->done("{$user->pseudo} est réactivé·e.");
    }

    /** Déconnecte le compte de tous ses appareils (supprime ses jetons API). */
    public function revokeTokens(User $user): RedirectResponse
    {
        abort_if($user->isAdmin(), 404);
        $user->tokens()->delete();
        $this->log('user.revoke_tokens', $user);
        app(Notifier::class)->send($user, 'account', 'Tu as été déconnecté de tes appareils', 'Par sécurité, l’équipe Tik Tak a fermé toutes tes sessions. Reconnecte-toi avec ton mot de passe.', ['type' => 'profile']);

        return $this->done('Tous les appareils de ce compte sont déconnectés.');
    }

    /** Envoie à l’utilisateur un lien de réinitialisation du mot de passe. */
    public function sendPasswordReset(User $user): RedirectResponse
    {
        abort_if($user->isAdmin(), 404);
        Password::sendResetLink(['email' => $user->email]);
        $this->log('user.password_reset_link', $user);

        return $this->done('Lien de réinitialisation envoyé.');
    }

    /** Supprime définitivement un compte. */
    public function destroy(User $user): RedirectResponse
    {
        abort_if($user->isAdmin(), 404);
        $this->log('user.delete', null, ['pseudo' => $user->pseudo, 'email' => $user->email]);
        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->contents()->get()->each->delete();
            if ($user->avatar_path) {
                Storage::disk('public')->delete($user->avatar_path);
            }
            $user->delete();
        });

        return redirect()->route('admin.users.index')->with('success', 'Compte supprimé.');
    }

    /* ---------- Profils enfants ---------- */

    /** Liste des profils enfants de tous les comptes. */
    public function children(Request $request): Response
    {
        $like = $this->like($request->string('q')->toString());
        $page = ChildProfile::with(['parent:id,pseudo,email', 'themes:id,label'])
            ->when($like, fn ($q) => $q->where('name', 'like', $like)->orWhereHas('parent', fn ($p) => $p->where('pseudo', 'like', $like)))
            ->latest()->paginate(25)->withQueryString();

        return Inertia::render('admin/enfants', [
            'children' => $this->paginated($page, fn (ChildProfile $c) => [
                'id' => $c->id, 'name' => $c->name, 'age' => $c->age, 'points' => $c->points, 'daily_limit_min' => $c->daily_limit_min,
                'used_min' => $c->usedMinutesToday(), 'themes' => $c->themes->pluck('label'),
                'parent' => $c->parent?->pseudo, 'parent_id' => $c->parent_id,
                'locked' => (bool) $c->code_locked_until?->isFuture(),
            ]),
            'filters' => ['q' => $request->query('q')],
        ]);
    }

    /** Modifie un profil enfant (âge, limite quotidienne, thèmes). */
    public function updateChild(Request $request, ChildProfile $child): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'age' => ['required', 'integer', 'min:1', 'max:12'],
            'daily_limit_min' => ['required', 'integer', 'min:5', 'max:240'],
            'points' => ['required', 'integer', 'min:0'],
            'unlock' => ['boolean'],
        ]);
        $child->fill($data);
        $child->points = $data['points'];
        if ($data['unlock'] ?? false) {
            $child->failed_code_attempts = 0;
            $child->code_locked_until = null;
        }
        $changed = collect(array_keys($child->getDirty()))
            ->map(fn ($k) => ['name' => 'prénom', 'age' => 'âge', 'daily_limit_min' => 'limite quotidienne', 'points' => 'points', 'failed_code_attempts' => 'code de sortie débloqué'][$k] ?? null)
            ->filter()->unique();
        $child->save();
        $this->log('child.update', $child);
        if ($changed->isNotEmpty()) {
            app(Notifier::class)->send($child->parent, 'account', "Le profil enfant de {$child->name} a été modifié par l’équipe Tik Tak", 'Modifié : '.$changed->join(', ', ' et ').'.', ['type' => 'children']);
        }

        return $this->done('Profil enfant enregistré.');
    }

    /** Supprime un profil enfant. */
    public function destroyChild(ChildProfile $child): RedirectResponse
    {
        $child->parent?->tokens()->where('name', "child-session:{$child->id}")->delete();
        $this->log('child.delete', null, ['name' => $child->name, 'parent_id' => $child->parent_id]);
        $child->delete();

        return $this->done('Profil enfant supprimé.');
    }

    /* ---------- Accords parentaux ---------- */

    /** Liste des demandes d’accord parental. */
    public function consents(Request $request): Response
    {
        $status = $request->validate(['status' => ['nullable', Rule::enum(ConsentStatus::class)]])['status'] ?? null;
        $page = ParentalConsent::with('teen:id,pseudo,email,birthdate,status')
            ->when($status, fn ($q, $s) => $q->where('status', $s))
            ->latest()->paginate(25)->withQueryString();

        return Inertia::render('admin/accords', [
            'consents' => $this->paginated($page, fn (ParentalConsent $c) => [
                'id' => $c->id, 'parent_email' => $c->parent_email,
                'teen' => $c->teen?->pseudo, 'teen_id' => $c->teen_id, 'teen_age' => $c->teen?->age(), 'teen_status' => $c->teen?->status->value,
                'status' => $c->isOpen() || $c->status !== ConsentStatus::Pending ? $c->status->value : 'expired',
                'expires_at' => $c->expires_at->format('d/m/Y H:i'),
                'responded_at' => $c->responded_at?->format('d/m/Y H:i'),
                'created_at' => $c->created_at?->format('d/m/Y H:i'),
            ]),
            'filters' => ['status' => $status],
        ]);
    }

    /** Valide manuellement un accord parental et active le compte ado. */
    public function acceptConsent(ParentalConsent $consent, ParentalConsentService $service): RedirectResponse
    {
        $service->accept($consent, request()->ip());
        $this->log('consent.accept_manual', $consent->teen);

        return $this->done('Accord validé : le compte est activé.');
    }

    /** Refuse un accord parental. */
    public function refuseConsent(ParentalConsent $consent, ParentalConsentService $service): RedirectResponse
    {
        $service->refuse($consent, request()->ip());
        $this->log('consent.refuse_manual', $consent->teen);

        return $this->done('Demande refusée.');
    }

    /** Renvoie l’e-mail de demande d’accord au parent. */
    public function resendConsent(ParentalConsent $consent, ParentalConsentService $service): RedirectResponse
    {
        abort_unless($consent->teen?->status === UserStatus::PendingConsent, 422, 'Ce compte n’attend plus d’accord.');
        $service->request($consent->teen, $consent->parent_email);
        $this->log('consent.resend', $consent->teen);

        return $this->done('Nouvelle demande envoyée au parent.');
    }

    /* ---------- Outils ---------- */

    /** Libellés des champs du profil, pour expliquer à l'utilisateur ce que l'équipe a changé. */
    private const FIELD_LABELS = [
        'pseudo' => 'pseudonyme', 'name' => 'nom', 'email' => 'adresse e-mail', 'password' => 'mot de passe',
        'birthdate' => 'date de naissance', 'role' => 'type de profil', 'status' => 'statut du compte', 'bio' => 'bio',
        'points' => 'points', 'daily_limit_min' => 'limite quotidienne', 'daily_video_quota' => 'quota de vidéos par jour',
        'leaderboard_opt_in' => 'présence au classement', 'allow_messages' => 'messages privés', 'themes' => 'thèmes',
    ];

    /** @param  list<string>  $changes */
    private function notifyProfileChanges(User $user, array $changes, int $previousQuota): void
    {
        $labels = collect($changes)->map(fn ($c) => self::FIELD_LABELS[$c] ?? null)->filter()->unique()->values();
        if ($labels->isEmpty()) {
            return;
        }
        $body = 'Modifié : '.$labels->join(', ', ' et ').'.';
        if (in_array('daily_video_quota', $changes, true)) {
            $body .= " Ton quota passe de {$previousQuota} à {$user->daily_video_quota} vidéos par jour.";
        }
        app(Notifier::class)->send($user, 'account', 'Ton profil a été modifié par l’équipe Tik Tak', $body, ['type' => 'profile']);
    }

    /** @return array<string, mixed> */
    private function userData(Request $request, ?User $user = null): array
    {
        $request->merge(['email' => mb_strtolower((string) $request->input('email'))]);

        $data = $request->validate([
            'pseudo' => ['required', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('users', 'pseudo')->ignore($user?->id)],
            'name' => ['nullable', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'password' => [$user ? 'nullable' : 'required', 'string', 'max:255', PasswordRule::defaults()],
            'birthdate' => ['nullable', 'date_format:Y-m-d', 'before:today'],
            'role' => ['required', Rule::in(['adult', 'teen'])],
            'status' => ['nullable', Rule::enum(UserStatus::class)],
            'bio' => ['nullable', 'string', 'max:160'],
            'points' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'daily_limit_min' => ['nullable', 'integer', 'min:5', 'max:600'],
            // Quota de vidéos par jour : 30 max. pour un mineur, 60 pour un majeur.
            'daily_video_quota' => ['nullable', 'integer', 'min:1', 'max:'.($request->input('role') === 'teen' ? 30 : 60)],
            'leaderboard_opt_in' => ['boolean'],
            'allow_messages' => ['boolean'],
            'themes' => ['nullable', 'array'],
            'themes.*' => ['string', Rule::exists('themes', 'slug')],
        ], [
            'pseudo.unique' => 'Ce pseudonyme est déjà utilisé par un autre compte.',
            'email.unique' => 'Cette adresse e-mail est déjà utilisée par un autre compte.',
            'daily_video_quota.integer' => 'Le quota doit être un nombre entier de vidéos.',
            'daily_video_quota.min' => 'Le quota doit être d’au moins 1 vidéo par jour.',
            'daily_video_quota.max' => 'Le quota ne peut pas dépasser :max vidéos par jour pour ce profil.',
            'daily_limit_min.min' => 'La limite quotidienne doit être d’au moins 5 minutes.',
            'daily_limit_min.max' => 'La limite quotidienne ne peut pas dépasser 600 minutes.',
        ]);

        // Colonnes non nulles : une valeur vide garde la valeur actuelle.
        foreach (['password', 'status', 'points', 'daily_limit_min', 'daily_video_quota'] as $key) {
            if (array_key_exists($key, $data) && $data[$key] === null) {
                unset($data[$key]);
            }
        }

        return $data;
    }

    /** @return array<string, mixed> */
    private function userRow(User $u): array
    {
        return [
            'id' => $u->id,
            'pseudo' => $u->pseudo,
            'email' => $u->email,
            'role' => $u->role->value,
            'role_label' => $u->role->label(),
            'age' => $u->age(),
            'status' => $u->status->value,
            'status_label' => $u->status->label(),
            'points' => $u->points,
            'children' => (int) ($u->children_count ?? 0),
            'contents' => (int) ($u->contents_count ?? 0),
            'created_at' => $u->created_at?->format('d/m/Y'),
        ];
    }
}
