<?php

namespace App\Enums;

/** Format d’un contenu : vidéo (YouTube ou fichier) ou article. */
enum ContentFormat: string
{
    case Video = 'video';
    case Article = 'article';

    /** Libellé en français affiché dans l’application et le back-office. */
    public function label(): string
    {
        return match ($this) {
            self::Video => 'Vidéo',
            self::Article => 'Article',
        };
    }
}
