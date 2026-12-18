<?php

namespace App\Models;

use App\Enums\ConsentStatus;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Demande d'accord parental d'un mineur de 13 ou 14 ans.
 * Seule l'empreinte SHA-256 du jeton envoyé par e-mail est stockée.
 *
 * @property int $id
 * @property int $teen_id
 * @property string $parent_email
 * @property string $token_hash
 * @property ConsentStatus $status
 * @property Carbon $expires_at
 * @property Carbon|null $responded_at
 * @property string|null $responder_ip
 */
#[Hidden(['token_hash'])]
class ParentalConsent extends Model
{
    protected $fillable = ['parent_email', 'token_hash', 'status', 'expires_at'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['status' => ConsentStatus::class, 'expires_at' => 'datetime', 'responded_at' => 'datetime'];
    }

    /** Adolescent pour qui l’accord est demandé. */
    public function teen(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teen_id');
    }

    /** Retrouve une demande à partir du jeton (seul son hash est stocké). */
    public static function findByToken(string $token): ?self
    {
        return self::where('token_hash', hash('sha256', $token))->first();
    }

    /** Vrai si la demande attend encore une réponse et n’a pas expiré. */
    public function isOpen(): bool
    {
        return $this->status === ConsentStatus::Pending && $this->expires_at->isFuture();
    }
}
