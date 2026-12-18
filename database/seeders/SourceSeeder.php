<?php

namespace Database\Seeders;

use App\Models\Source;
use Illuminate\Database\Seeder;

/** Sources partenaires de départ (modifiables dans le back-office). */
class SourceSeeder extends Seeder
{
    public function run(): void
    {
        $sources = [
            ['slug' => 'institut-du-cerveau', 'name' => 'Institut du Cerveau', 'website' => 'https://institutducerveau.org', 'description' => 'Un centre de recherche dédié au cerveau. Des connaissances issues de travaux scientifiques, expliquées par ses spécialistes.'],
            ['slug' => 'cnrs', 'name' => 'CNRS', 'website' => 'https://www.cnrs.fr', 'description' => 'Le Centre national de la recherche scientifique partage les découvertes de ses laboratoires.'],
            ['slug' => 'arte', 'name' => 'ARTE', 'website' => 'https://www.arte.tv', 'description' => 'Documentaires et formats courts sur l’histoire, les sciences et la culture.'],
            ['slug' => 'inria', 'name' => 'Inria', 'website' => 'https://www.inria.fr', 'description' => 'L’institut national de recherche en sciences et technologies du numérique.'],
            ['slug' => 'philosophie-magazine', 'name' => 'Philosophie Magazine', 'website' => 'https://www.philomag.com', 'description' => 'Les grandes questions philosophiques appliquées au quotidien.'],
        ];

        foreach ($sources as $source) {
            Source::updateOrCreate(['slug' => $source['slug']], $source + ['is_verified' => true, 'is_active' => true]);
        }
    }
}
