<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Source partenaire (Institut du Cerveau, CNRS, chaîne YouTube…).
 *
 * @property int $id
 * @property string $slug
 * @property string $name
 * @property string|null $description
 * @property string|null $website
 * @property string|null $youtube_channel_id
 * @property string|null $logo_url
 * @property bool $is_verified
 * @property bool $is_active
 */
class Source extends Model
{
    protected $fillable = ['slug', 'name', 'description', 'website', 'youtube_channel_id', 'logo_url', 'is_verified', 'is_active'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['is_verified' => 'boolean', 'is_active' => 'boolean'];
    }

    /** Contenus issus de cette source. */
    public function contents(): HasMany
    {
        return $this->hasMany(Content::class);
    }
}
