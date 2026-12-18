<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * Paramètres globaux modifiables depuis le back-office (clé → valeur JSON).
 *
 * @property string $key
 * @property mixed $value
 */
class AppSetting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['value' => 'json'];
    }

    /** Valeurs par défaut et libellés affichés dans le back-office. */
    public const DEFAULTS = [
        'digest_size' => ['value' => 10, 'type' => 'int', 'label' => 'Quota de vidéos par jour par défaut (nouveaux comptes, profils enfants)'],
        'shorts_only_feed' => ['value' => true, 'type' => 'bool', 'label' => 'Flux : formats courts uniquement (3 min max.)'],
        'quiz_points' => ['value' => 20, 'type' => 'int', 'label' => 'Points par bonne réponse (par défaut)'],
        'default_daily_limit_min' => ['value' => 45, 'type' => 'int', 'label' => 'Limite quotidienne par défaut (min)'],
        'registrations_open' => ['value' => true, 'type' => 'bool', 'label' => 'Inscriptions ouvertes'],
        'content_creation_enabled' => ['value' => true, 'type' => 'bool', 'label' => 'Création de vidéos par les utilisateurs'],
        'auto_publish_adults' => ['value' => false, 'type' => 'bool', 'label' => 'Publier sans relecture les vidéos des majeurs'],
        'comments_enabled' => ['value' => true, 'type' => 'bool', 'label' => 'Commentaires activés'],
        'messages_enabled' => ['value' => true, 'type' => 'bool', 'label' => 'Messagerie activée'],
        'max_upload_mb' => ['value' => 100, 'type' => 'int', 'label' => 'Taille max. des vidéos importées (Mo)'],
        'support_email' => ['value' => 'support@tiktak.app', 'type' => 'string', 'label' => 'E-mail du support'],
    ];

    /** Lit un paramètre global (mis en cache). */
    public static function get(string $key, mixed $default = null): mixed
    {
        /** @var array<string, mixed> $all */
        $all = Cache::rememberForever('app_settings', fn () => self::query()->pluck('value', 'key')->all());

        return $all[$key] ?? self::DEFAULTS[$key]['value'] ?? $default;
    }

    /** Enregistre un paramètre global et vide le cache. */
    public static function put(string $key, mixed $value): void
    {
        self::updateOrCreate(['key' => $key], ['value' => $value]);
        Cache::forget('app_settings');
    }
}
