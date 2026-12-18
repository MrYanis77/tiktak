<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * @property int $id
 * @property int $conversation_id
 * @property int $user_id
 * @property string $body
 * @property bool $is_hidden
 */
class Message extends Model
{
    protected $fillable = ['body'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['is_hidden' => 'boolean'];
    }

    /** Conversation du message. */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    /** Expéditeur. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Signalements visant ce message. */
    public function reports(): MorphMany
    {
        return $this->morphMany(Report::class, 'reportable');
    }
}
