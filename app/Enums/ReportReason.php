<?php

namespace App\Enums;

/** Motifs proposés sur l'écran 36 · Signaler (et 39 · Problème de lecture). */
enum ReportReason: string
{
    case Inappropriate = 'inappropriate';
    case Misleading = 'misleading';
    case Hateful = 'hateful';
    case Violent = 'violent';
    case Spam = 'spam';
    case Harassment = 'harassment';
    case Playback = 'playback';
    case Other = 'other';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::Inappropriate => 'Contenu inadapté à l’âge',
            self::Misleading => 'Information trompeuse',
            self::Hateful => 'Propos haineux',
            self::Violent => 'Violence ou contenu choquant',
            self::Spam => 'Spam ou publicité',
            self::Harassment => 'Harcèlement',
            self::Playback => 'Problème de lecture',
            self::Other => 'Autre',
        };
    }
}
