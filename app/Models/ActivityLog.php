<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Journal des actions du back-office (traçabilité).
 *
 * @property int $id
 * @property int|null $user_id
 * @property string $action
 * @property array<string, mixed>|null $properties
 * @property string|null $ip_address
 */
class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'action', 'subject_type', 'subject_id', 'properties', 'ip_address'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['properties' => 'array'];
    }

    /** Auteur de l’action. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Élément concerné par l’action (contenu, compte…). */
    public function subject(): MorphTo
    {
        return $this->morphTo();
    }

    /** @param  array<string, mixed>  $properties */
    public static function record(string $action, ?Model $subject = null, array $properties = []): self
    {
        return self::create([
            'user_id' => auth()->id(),
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'properties' => $properties ?: null,
            'ip_address' => request()->ip(),
        ]);
    }
}
