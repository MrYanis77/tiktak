<?php

namespace App\Enums;

/** Type de compte. Les enfants de moins de 13 ans n'ont pas de compte (ChildProfile). */
enum UserRole: string
{
    case Adult = 'adult';
    case Teen = 'teen';
    case Admin = 'admin';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::Adult => 'Majeur',
            self::Teen => 'Mineur',
            self::Admin => 'Admin',
        };
    }

    /** Classes d'âge visibles par ce type de compte. */
    public function audiences(): array
    {
        return match ($this) {
            self::Teen => [Audience::All->value, Audience::Teen->value],
            default => Audience::values(),
        };
    }
}
