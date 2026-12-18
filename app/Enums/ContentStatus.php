<?php

namespace App\Enums;

/** Cycle de vie d’un contenu : en attente de validation, publié, refusé ou masqué. */
enum ContentStatus: string
{
    case Pending = 'pending';
    case Published = 'published';
    case Rejected = 'rejected';
    case Hidden = 'hidden';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::Pending => 'À classer',
            self::Published => 'Publié',
            self::Rejected => 'Rejeté',
            self::Hidden => 'Masqué',
        };
    }
}
