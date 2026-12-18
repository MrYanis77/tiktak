<?php

namespace App\Enums;

/** État d’un compte : actif, suspendu ou en attente d’accord parental. */
enum UserStatus: string
{
    case Active = 'active';
    case PendingConsent = 'pending_consent';
    case Suspended = 'suspended';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::Active => 'Actif',
            self::PendingConsent => 'Accord parental en attente',
            self::Suspended => 'Suspendu',
        };
    }
}
