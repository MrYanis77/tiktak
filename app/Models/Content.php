<?php

namespace App\Models;

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\ContentStatus;
use App\Enums\VideoProvider;
use App\Services\YouTube;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Contenu du flux : vidéo YouTube, vidéo importée ou article.
 *
 * @property int $id
 * @property string $slug
 * @property int|null $user_id
 * @property int|null $source_id
 * @property int|null $theme_id
 * @property string $title
 * @property string|null $summary
 * @property string|null $body
 * @property ContentFormat $format
 * @property VideoProvider $provider
 * @property string|null $youtube_id
 * @property string|null $video_path
 * @property string|null $thumbnail_url
 * @property string|null $author
 * @property int $duration_seconds
 * @property Audience $audience
 * @property ContentStatus $status
 * @property string|null $rejection_reason
 * @property string $origin
 * @property list<array{label: string, url?: string|null}>|null $cited_sources
 * @property bool $comments_enabled
 * @property int $views_count
 * @property int $likes_count
 * @property int $saves_count
 * @property int $shares_count
 * @property int $comments_count
 * @property int|null $reviewed_by
 * @property Carbon|null $reviewed_at
 * @property Carbon|null $published_at
 * @property Carbon|null $created_at
 */
class Content extends Model
{
    protected $fillable = [
        'title', 'summary', 'body', 'format', 'provider', 'youtube_id', 'video_path', 'thumbnail_url',
        'author', 'duration_seconds', 'audience', 'theme_id', 'source_id', 'cited_sources', 'comments_enabled',
    ];

    protected $attributes = ['status' => 'pending', 'origin' => 'user'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return [
            'format' => ContentFormat::class,
            'provider' => VideoProvider::class,
            'audience' => Audience::class,
            'status' => ContentStatus::class,
            'cited_sources' => 'array',
            'comments_enabled' => 'boolean',
            'reviewed_at' => 'datetime',
            'published_at' => 'datetime',
        ];
    }

    /** Génère un slug unique à la création et fait le ménage à la suppression. */
    protected static function booted(): void
    {
        static::creating(function (Content $content) {
            $content->slug ??= Str::limit(Str::slug($content->title), 100, '').'-'.Str::lower(Str::random(6));
        });

        static::deleting(function (Content $content) {
            if ($content->video_path) {
                Storage::disk('public')->delete($content->video_path);
            }
        });
    }

    /** Les URL utilisent le slug plutôt que l’identifiant. */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /* ---------- Relations ---------- */

    /** Utilisateur qui a proposé le contenu. */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** Source (chaîne, média) d’où vient le contenu. */
    public function source(): BelongsTo
    {
        return $this->belongsTo(Source::class);
    }

    /** Thème du contenu. */
    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class);
    }

    /** Quiz associé. */
    public function quiz(): HasOne
    {
        return $this->hasOne(Quiz::class);
    }

    /** Utilisateurs qui ont aimé le contenu. */
    public function likers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'content_likes');
    }

    /** Utilisateurs qui l’ont sauvegardé. */
    public function savers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'content_saves');
    }

    /** Commentaires du contenu. */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /** Visionnages enregistrés. */
    public function views(): HasMany
    {
        return $this->hasMany(ContentView::class);
    }

    /** Signalements visant ce contenu. */
    public function reports(): MorphMany
    {
        return $this->morphMany(Report::class, 'reportable');
    }

    /** Administrateur qui a validé ou refusé le contenu. */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /* ---------- Requêtes ---------- */

    /** @param  Builder<Content>  $query */
    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', ContentStatus::Published);
    }

    /**
     * Contenus publiés qu'un compte a le droit de voir selon son âge.
     *
     * @param  Builder<Content>  $query
     */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return $query->published()->whereIn('audience', $user->allowedAudiences());
    }

    /**
     * Formats courts : vidéos de 3 minutes maximum (Shorts YouTube, vidéos filmées dans l'app).
     *
     * @param  Builder<Content>  $query
     */
    public function scopeShorts(Builder $query): Builder
    {
        return $query->where('contents.format', ContentFormat::Video)
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $d) => $d->where('contents.duration_seconds', '>', 0)->where('contents.duration_seconds', '<=', YouTube::SHORT_MAX_SECONDS))
                // Vidéos importées depuis le téléphone (3 min max. à l'envoi) dont la durée n'a pas pu être lue.
                ->orWhere(fn (Builder $u) => $u->where('contents.provider', VideoProvider::Upload)->where('contents.duration_seconds', 0)));
    }

    /** Vrai pour une vidéo courte (format « short », ≤ 3 minutes). */
    public function isShort(): bool
    {
        return $this->format === ContentFormat::Video
            && (YouTube::isShort($this->duration_seconds) || ($this->provider === VideoProvider::Upload && $this->duration_seconds === 0));
    }

    /** Le contenu est publié et adapté à l’âge de l’utilisateur. */
    public function isVisibleTo(User $user): bool
    {
        return $this->status === ContentStatus::Published && in_array($this->audience->value, $user->allowedAudiences(), true);
    }

    /* ---------- Médias ---------- */

    /** URL de lecture de la vidéo. */
    public function videoUrl(): ?string
    {
        return match ($this->provider) {
            VideoProvider::YouTube => $this->youtube_id ? "https://www.youtube.com/watch?v={$this->youtube_id}" : null,
            VideoProvider::Upload => $this->video_path ? Storage::disk('public')->url($this->video_path) : null,
            default => null,
        };
    }

    /** URL du lecteur intégré YouTube. */
    public function embedUrl(): ?string
    {
        return $this->provider === VideoProvider::YouTube && $this->youtube_id
            ? "https://www.youtube-nocookie.com/embed/{$this->youtube_id}?playsinline=1&rel=0&modestbranding=1"
            : null;
    }

    /** Miniature à afficher. */
    public function thumbnail(): ?string
    {
        if ($this->thumbnail_url) {
            return $this->thumbnail_url;
        }

        return $this->youtube_id ? "https://i.ytimg.com/vi/{$this->youtube_id}/hqdefault.jpg" : null;
    }

    /** Durée lisible, par ex. « 1:05 ». */
    public function durationLabel(): string
    {
        $s = $this->duration_seconds;

        return $s >= 3600
            ? sprintf('%d:%02d:%02d', intdiv($s, 3600), intdiv($s % 3600, 60), $s % 60)
            : sprintf('%d:%02d', intdiv($s, 60), $s % 60);
    }

    /** Publie le contenu et mémorise l’administrateur qui l’a validé. */
    public function publish(?User $reviewer = null): void
    {
        $this->status = ContentStatus::Published;
        $this->rejection_reason = null;
        $this->published_at ??= now();
        $this->reviewed_by = $reviewer?->id;
        $this->reviewed_at = now();
        $this->save();
    }
}
