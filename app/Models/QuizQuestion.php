<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $quiz_id
 * @property string $question
 * @property list<string> $options
 * @property int $correct_option
 * @property string|null $explanation
 * @property string|null $source
 * @property int $position
 */
class QuizQuestion extends Model
{
    protected $fillable = ['question', 'options', 'correct_option', 'explanation', 'source', 'position'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['options' => 'array', 'correct_option' => 'integer'];
    }

    /** Quiz parent. */
    public function quiz(): BelongsTo
    {
        return $this->belongsTo(Quiz::class);
    }
}
