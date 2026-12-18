<?php

namespace App\Models;

use App\Enums\Audience;
use App\Enums\ContentStatus;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Profil enfant (moins de 13 ans), sans compte ni e-mail, rattaché à un majeur.
 *
 * @property int $id
 * @property int $parent_id
 * @property string $name
 * @property int $age
 * @property string|null $exit_code
 * @property int $daily_limit_min
 * @property int $points
 * @property int $failed_code_attempts
 * @property Carbon|null $code_locked_until
 */
#[Hidden(['exit_code', 'failed_code_attempts', 'code_locked_until'])]
class ChildProfile extends Model
{
    protected $fillable = ['name', 'age', 'daily_limit_min'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['exit_code' => 'hashed', 'code_locked_until' => 'datetime'];
    }

    /** Compte adulte propriétaire du profil. */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'parent_id');
    }

    /** Thèmes autorisés par le parent. */
    public function themes(): BelongsToMany
    {
        return $this->belongsToMany(Theme::class);
    }

    /** Vidéos autorisées ou bloquées explicitement par le parent. */
    public function contentRules(): BelongsToMany
    {
        return $this->belongsToMany(Content::class, 'child_profile_content')->withPivot('rule')->withTimestamps();
    }

    /** Contenus explicitement autorisés. */
    public function allowedContents(): BelongsToMany
    {
        return $this->contentRules()->wherePivot('rule', 'allowed');
    }

    /** Contenus bloqués par le parent. */
    public function blockedContents(): BelongsToMany
    {
        return $this->contentRules()->wherePivot('rule', 'blocked');
    }

    /** Historique de visionnage de l’enfant. */
    public function views(): HasMany
    {
        return $this->hasMany(ContentView::class);
    }

    /** Quiz tentés par l’enfant. */
    public function quizAttempts(): HasMany
    {
        return $this->hasMany(QuizAttempt::class);
    }

    /** Minutes regardées aujourd'hui. */
    public function usedMinutesToday(): int
    {
        return (int) ceil($this->views()->whereDate('viewed_on', today())->sum('watched_seconds') / 60);
    }

    /**
     * Contenus visibles par l'enfant : publiés, « Tous publics », dans ses thèmes
     * (ou autorisés explicitement), jamais bloqués.
     *
     * @return Builder<Content>
     */
    public function visibleContents(): Builder
    {
        $themeIds = $this->themes()->pluck('themes.id');
        $allowed = $this->allowedContents()->pluck('contents.id');
        $blocked = $this->blockedContents()->pluck('contents.id');

        return Content::query()
            ->where('status', ContentStatus::Published)
            ->where('audience', Audience::All)
            ->whereNotIn('id', $blocked)
            ->where(fn (Builder $q) => $q->whereIn('theme_id', $themeIds)->orWhereIn('id', $allowed));
    }
}
