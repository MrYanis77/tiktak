<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * @property int $id
 * @property int $content_id
 * @property int $user_id
 * @property int|null $parent_id
 * @property string $body
 * @property bool $is_hidden
 */
class Comment extends Model
{
    protected $fillable = ['body', 'parent_id'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['is_hidden' => 'boolean'];
    }

    /** Contenu commenté. */
    public function content(): BelongsTo
    {
        return $this->belongsTo(Content::class);
    }

    /** Auteur du commentaire. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Réponses à ce commentaire. */
    public function replies(): HasMany
    {
        return $this->hasMany(Comment::class, 'parent_id');
    }

    /** Commentaire auquel celui-ci répond. */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(Comment::class, 'parent_id');
    }

    /** Signalements visant ce commentaire. */
    public function reports(): MorphMany
    {
        return $this->morphMany(Report::class, 'reportable');
    }
}
