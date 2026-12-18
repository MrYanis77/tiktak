<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Une ligne par contenu, par jour et par spectateur (compte ou profil enfant).
 *
 * @property int $id
 * @property int|null $user_id
 * @property int|null $child_profile_id
 * @property int $content_id
 * @property int $watched_seconds
 * @property bool $completed
 * @property Carbon $viewed_on
 */
class ContentView extends Model
{
    protected $fillable = ['user_id', 'child_profile_id', 'content_id', 'watched_seconds', 'completed', 'viewed_on'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['completed' => 'boolean', 'viewed_on' => 'date'];
    }

    /** Contenu regardé. */
    public function content(): BelongsTo
    {
        return $this->belongsTo(Content::class);
    }

    /** Utilisateur qui a regardé. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
