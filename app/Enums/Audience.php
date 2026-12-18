<?php

namespace App\Enums;

/** Classe d'âge d'un contenu. */
enum Audience: string
{
    case All = 'all';
    case Teen = '13';
    case Adult = '18';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::All => 'Tous publics',
            self::Teen => '13+',
            self::Adult => '18+',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
