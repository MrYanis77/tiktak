<?php

namespace App\Models;

use App\Enums\Audience;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Notifications\ResetPasswordNotification;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;

/**
 * @property int $id
 * @property string $pseudo
 * @property string|null $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property Carbon|null $birthdate
 * @property UserRole $role
 * @property bool $is_super_admin
 * @property UserStatus $status
 * @property string|null $suspension_reason
 * @property string|null $bio
 * @property string|null $avatar_path
 * @property int $points
 * @property int $streak_days
 * @property Carbon|null $last_active_on
 * @property bool $leaderboard_opt_in
 * @property string $appearance
 * @property int $daily_limit_min
 * @property int $reminder_before_min
 * @property int $daily_video_quota
 * @property bool $allow_messages
 * @property Carbon|null $terms_accepted_at
 * @property bool $follows_team
 * @property Carbon|null $last_login_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Champs assignables en masse. `role`, `status`, `is_super_admin` et `points`
     * ne le sont pas : ils ne se modifient que depuis le code serveur / le back-office.
     *
     * @var list<string>
     */
    protected $fillable = [
        'pseudo', 'name', 'email', 'password', 'birthdate', 'bio',
        'appearance', 'daily_limit_min', 'reminder_before_min', 'daily_video_quota', 'leaderboard_opt_in', 'allow_messages',
    ];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'birthdate' => 'date',
            'role' => UserRole::class,
            'status' => UserStatus::class,
            'is_super_admin' => 'boolean',
            'last_active_on' => 'date',
            'leaderboard_opt_in' => 'boolean',
            'allow_messages' => 'boolean',
            'last_login_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'follows_team' => 'boolean',
        ];
    }

    /* ---------- Relations ---------- */

    /** Thèmes préférés. */
    public function themes(): BelongsToMany
    {
        return $this->belongsToMany(Theme::class);
    }

    /** Contenus créés par l’utilisateur. */
    public function contents(): HasMany
    {
        return $this->hasMany(Content::class);
    }

    /** Profils enfants gérés par ce compte. */
    public function children(): HasMany
    {
        return $this->hasMany(ChildProfile::class, 'parent_id');
    }

    /** Contenus aimés. */
    public function likedContents(): BelongsToMany
    {
        return $this->belongsToMany(Content::class, 'content_likes')->withPivot('created_at');
    }

    /** Contenus sauvegardés. */
    public function savedContents(): BelongsToMany
    {
        return $this->belongsToMany(Content::class, 'content_saves')->withPivot('created_at');
    }

    /** Historique de visionnage. */
    public function views(): HasMany
    {
        return $this->hasMany(ContentView::class);
    }

    /** Quiz tentés. */
    public function quizAttempts(): HasMany
    {
        return $this->hasMany(QuizAttempt::class);
    }

    /** Commentaires écrits. */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /** Comptes que je suis. */
    public function following(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'follower_id', 'followed_id')->withPivot('created_at');
    }

    /** Comptes qui me suivent. */
    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'followed_id', 'follower_id')->withPivot('created_at');
    }

    /** Comptes que j'ai bloqués (ils ne peuvent plus me contacter ni me suivre). */
    public function blockedUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'user_blocks', 'user_id', 'blocked_id')->withTimestamps();
    }

    /** Comptes qui m'ont bloqué. */
    public function blockedBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'user_blocks', 'blocked_id', 'user_id')->withTimestamps();
    }

    /** Vrai si l'un des deux comptes a bloqué l'autre. */
    public function isBlockedWith(User $other): bool
    {
        return $this->blockedUsers()->whereKey($other->id)->exists() || $this->blockedBy()->whereKey($other->id)->exists();
    }

    /** Conversations privées. */
    public function conversations(): BelongsToMany
    {
        return $this->belongsToMany(Conversation::class)->withPivot('last_read_at');
    }

    /** Demandes d’accord parental (compte ado). */
    public function parentalConsents(): HasMany
    {
        return $this->hasMany(ParentalConsent::class, 'teen_id');
    }

    /* ---------- Règles métier ---------- */

    /** Préférence du nombre de vidéos par jour, bornée au maximum autorisé pour ce profil. */
    public function setVideoQuota(int $quota): void
    {
        $this->daily_video_quota = max(1, min($quota, $this->maxVideoQuota()));
    }

    /** E-mail de réinitialisation du mot de passe en français. */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    /** Vrai pour un administrateur du back-office. */
    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    /** Vrai si le compte n’est ni suspendu ni en attente d’accord. */
    public function isActive(): bool
    {
        return $this->status === UserStatus::Active;
    }

    /** Majeurs et mineurs actifs peuvent créer des vidéos et des quiz. */
    public function canCreateContent(): bool
    {
        return $this->isActive() && in_array($this->role, [UserRole::Adult, UserRole::Teen], true);
    }

    /** @return list<string> */
    public function allowedAudiences(): array
    {
        return $this->role->audiences();
    }

    /** Public maximal autorisé selon l’âge (ado ou adulte). */
    public function maxAudience(): Audience
    {
        return $this->role === UserRole::Teen ? Audience::Teen : Audience::Adult;
    }

    /** Quota maximal de vidéos par jour : plus bas pour les mineurs (prévention). */
    public function maxVideoQuota(): int
    {
        return $this->role === UserRole::Teen ? 30 : 60;
    }

    /** Vidéos commencées aujourd'hui (une vue est enregistrée après quelques secondes de lecture). */
    public function videosSeenToday(): int
    {
        return $this->views()->whereDate('viewed_on', today())->count();
    }

    /** Âge calculé à partir de la date de naissance. */
    public function age(): ?int
    {
        return $this->birthdate?->age;
    }

    /** URL de l’avatar. */
    public function avatarUrl(): ?string
    {
        return $this->avatar_path ? Storage::disk('public')->url($this->avatar_path) : null;
    }

    /** Met à jour la série de jours consécutifs (appelé à chaque activité). */
    public function touchStreak(): void
    {
        $today = today();
        if ($this->last_active_on?->isSameDay($today)) {
            return;
        }
        $this->streak_days = $this->last_active_on?->isSameDay($today->copy()->subDay()) ? $this->streak_days + 1 : 1;
        $this->last_active_on = $today;
        $this->save();
    }
}
