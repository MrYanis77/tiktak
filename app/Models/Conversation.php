<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon|null $last_message_at
 */
class Conversation extends Model
{
    protected $fillable = ['last_message_at'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['last_message_at' => 'datetime'];
    }

    /** Participants de la conversation. */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withPivot('last_read_at');
    }

    /** Messages de la conversation. */
    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    /** Dernier message, pour l’aperçu dans la liste. */
    public function latestMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    /** Vrai si l’utilisateur fait partie de la conversation. */
    public function hasParticipant(User $user): bool
    {
        return $this->users()->whereKey($user->id)->exists();
    }
}
