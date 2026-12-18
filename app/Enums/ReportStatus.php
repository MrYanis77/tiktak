<?php

namespace App\Enums;

/** Suivi d’un signalement par la modération. */
enum ReportStatus: string
{
    case New = 'new';
    case InProgress = 'in_progress';
    case Resolved = 'resolved';
    case Dismissed = 'dismissed';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::New => 'Nouveau',
            self::InProgress => 'En cours',
            self::Resolved => 'Traité',
            self::Dismissed => 'Classé sans suite',
        };
    }
}
