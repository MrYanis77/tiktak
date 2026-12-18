<?php

namespace Database\Seeders;

use App\Models\Theme;
use Illuminate\Database\Seeder;

/** Les 9 thèmes de la maquette (mêmes couleurs que l'app mobile). */
class ThemeSeeder extends Seeder
{
    public const THEMES = [
        ['slug' => 'sciences', 'label' => 'Sciences', 'color' => '#4ce3d0', 'icon' => 'atom', 'description' => 'Le vivant, le cerveau, l’univers et la matière.'],
        ['slug' => 'histoire', 'label' => 'Histoire', 'color' => '#f3bd72', 'icon' => 'landmark', 'description' => 'Grandes dates, civilisations et récits du passé.'],
        ['slug' => 'actus', 'label' => 'Actus vérifiées', 'color' => '#89bcff', 'icon' => 'shield-check', 'description' => 'L’actualité expliquée à partir de sources vérifiées.'],
        ['slug' => 'tech', 'label' => 'Tech', 'color' => '#b49bff', 'icon' => 'cpu', 'description' => 'Numérique, algorithmes et innovations.'],
        ['slug' => 'philo', 'label' => 'Philo', 'color' => '#d5b4f6', 'icon' => 'message-circle', 'description' => 'Grandes questions et idées pour débattre.'],
        ['slug' => 'eco', 'label' => 'Éco', 'color' => '#ebd16e', 'icon' => 'chart', 'description' => 'Économie du quotidien et grands enjeux.'],
        ['slug' => 'sante', 'label' => 'Santé', 'color' => '#ff9c96', 'icon' => 'heart', 'description' => 'Corps, alimentation, sommeil et prévention.'],
        ['slug' => 'nature', 'label' => 'Nature', 'color' => '#9ddda7', 'icon' => 'leaf', 'description' => 'Climat, biodiversité et écosystèmes.'],
        ['slug' => 'art', 'label' => 'Art', 'color' => '#f3a6d5', 'icon' => 'palette', 'description' => 'Œuvres, artistes et mouvements.'],
    ];

    public function run(): void
    {
        foreach (self::THEMES as $i => $theme) {
            Theme::updateOrCreate(['slug' => $theme['slug']], $theme + ['position' => $i, 'is_active' => true]);
        }
    }
}
