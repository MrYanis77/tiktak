<?php

namespace App\Models;

use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Carbon;

/**
 * Signalement d'un contenu, commentaire, message ou compte.
 *
 * @property int $id
 * @property string $reportable_type
 * @property int $reportable_id
 * @property int|null $reporter_id
 * @property int|null $child_profile_id
 * @property string $type
 * @property ReportReason $reason
 * @property string|null $details
 * @property ReportStatus $status
 * @property int|null $handled_by
 * @property string|null $resolution_note
 * @property Carbon|null $handled_at
 */
class Report extends Model
{
    protected $fillable = ['type', 'reason', 'details', 'reporter_id', 'child_profile_id'];

    protected $attributes = ['status' => 'new'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['reason' => ReportReason::class, 'status' => ReportStatus::class, 'handled_at' => 'datetime'];
    }

    /** Élément signalé : contenu, commentaire, message ou compte. */
    public function reportable(): MorphTo
    {
        return $this->morphTo();
    }

    /** Utilisateur qui a fait le signalement. */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    /** Profil enfant à l’origine du signalement, le cas échéant. */
    public function childProfile(): BelongsTo
    {
        return $this->belongsTo(ChildProfile::class);
    }

    /** Administrateur qui a traité le signalement. */
    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }
}
