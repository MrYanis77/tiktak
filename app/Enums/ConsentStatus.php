<?php

namespace App\Enums;

/** États d’une demande d’accord parental envoyée par e-mail (ados de 13–14 ans). */
enum ConsentStatus: string
{
    case Pending = 'pending';
    case Accepted = 'accepted';
    case Refused = 'refused';
    case Expired = 'expired';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::Pending => 'En attente',
            self::Accepted => 'Accepté',
            self::Refused => 'Refusé',
            self::Expired => 'Expiré',
        };
    }
}
