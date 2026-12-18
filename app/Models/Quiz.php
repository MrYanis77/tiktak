<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Quiz express associé à un contenu.
 *
 * @property int $id
 * @property int $content_id
 * @property string|null $title
 * @property int $points
 * @property bool $is_active
 */
class Quiz extends Model
{
    protected $fillable = ['title', 'points', 'is_active'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    /** Contenu auquel le quiz est rattaché. */
    public function content(): BelongsTo
    {
        return $this->belongsTo(Content::class);
    }

    /** Questions du quiz, dans l’ordre. */
    public function questions(): HasMany
    {
        return $this->hasMany(QuizQuestion::class)->orderBy('position');
    }

    /** Tentatives des utilisateurs. */
    public function attempts(): HasMany
    {
        return $this->hasMany(QuizAttempt::class);
    }
}
