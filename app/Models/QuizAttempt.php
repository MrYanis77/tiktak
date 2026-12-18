<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $quiz_id
 * @property int|null $user_id
 * @property int|null $child_profile_id
 * @property list<int> $answers
 * @property int $score
 * @property int $total
 * @property int $points_awarded
 */
class QuizAttempt extends Model
{
    protected $fillable = ['quiz_id', 'user_id', 'child_profile_id', 'answers', 'score', 'total', 'points_awarded'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        // Les réponses (index des options choisies) sont stockées en JSON
        // et relues sous forme de tableau PHP.
        return ['answers' => 'array'];
    }

    /** Quiz tenté. */
    public function quiz(): BelongsTo
    {
        return $this->belongsTo(Quiz::class);
    }

    /** Utilisateur (compte adulte ou ado). */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Profil enfant, si la tentative vient d’une session enfant. */
    public function childProfile(): BelongsTo
    {
        return $this->belongsTo(ChildProfile::class);
    }
}
