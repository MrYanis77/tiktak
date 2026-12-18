<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Thème / catégorie (Sciences, Histoire…).
 *
 * @property int $id
 * @property string $slug
 * @property string $label
 * @property string $color
 * @property string|null $icon
 * @property string|null $description
 * @property bool $is_active
 * @property int $position
 */
class Theme extends Model
{
    protected $fillable = ['slug', 'label', 'color', 'icon', 'description', 'is_active', 'position'];

    /** Conversion automatique des colonnes (dates, booléens, JSON, enums). */
    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    /** Contenus classés dans ce thème. */
    public function contents(): HasMany
    {
        return $this->hasMany(Content::class);
    }

    /** Utilisateurs qui ont choisi ce thème. */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class);
    }

    /** Filtre : uniquement les thèmes actifs. */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true)->orderBy('position');
    }
}
