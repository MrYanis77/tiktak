<?php

namespace App\Enums;

/** Origine d’une vidéo : lien YouTube ou fichier envoyé sur le serveur. */
enum VideoProvider: string
{
    case YouTube = 'youtube';
    case Upload = 'upload';
    case None = 'none';
}
