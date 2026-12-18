<?php

namespace Database\Seeders;

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\UserRole;
use App\Enums\VideoProvider;
use App\Models\ChildProfile;
use App\Models\Content;
use App\Models\Source;
use App\Models\Theme;
use App\Models\User;
use App\Services\ContentWriter;
use App\Services\YouTube;
use Illuminate\Database\Seeder;

/**
 * Données de démonstration (jamais en production) :
 *  - lina.moreau@email.fr / motdepasse12 (majeure, 2 profils enfants, code 1234)
 *  - emma.explore@email.fr / motdepasse12 (mineure, 16 ans)
 *  - contenus : articles avec quiz + vidéos YouTube importées si YOUTUBE_API_KEY est configurée.
 */
class DemoSeeder extends Seeder
{
    public function run(ContentWriter $writer, YouTube $youtube): void
    {
        $themes = Theme::pluck('id', 'slug');

        $lina = $this->user('lina.moreau@email.fr', 'LinaCurieuse', 'Lina Moreau', '1992-04-12', UserRole::Adult, ['sciences', 'actus', 'tech'], 1240, 12);
        $emma = $this->user('emma.explore@email.fr', 'EmmaExplore', null, now()->subYears(16)->format('Y-m-d'), UserRole::Teen, ['sciences', 'histoire', 'nature'], 380, 3);
        $lina->following()->syncWithoutDetaching([$emma->id]);

        foreach ([['Camille', 8, 45, ['sciences', 'nature']], ['Noé', 11, 30, ['sciences']]] as [$name, $age, $limit, $childThemes]) {
            $child = ChildProfile::firstOrNew(['parent_id' => $lina->id, 'name' => $name]);
            $child->fill(['age' => $age, 'daily_limit_min' => $limit]);
            $child->exit_code = '1234';
            $child->points = $age * 30;
            $lina->children()->save($child);
            $child->themes()->sync($themes->only($childThemes)->values());
        }

        // Articles de démonstration avec quiz (repris de la maquette).
        $articles = [
            ['Pourquoi notre cerveau oublie-t-il ?', 'sciences', 'institut-du-cerveau', 'L’oubli n’est pas une faille : il permet à notre mémoire de rester utile.', 720,
                ['Dormir aide-t-il à consolider les souvenirs ?', ['Oui', 'Non'], 0, 'Le sommeil réactive les souvenirs et renforce les connexions qui les portent.', 'Institut du Cerveau · Neurobiology of memory retention']],
            ['Comment la mémoire se construit-elle ?', 'sciences', 'institut-du-cerveau', 'De la mémoire de travail à la mémoire à long terme, le trajet d’un souvenir.', 480,
                ['Quelle structure du cerveau est essentielle pour former de nouveaux souvenirs ?', ['Le cervelet', 'L’hippocampe', 'Le bulbe rachidien'], 1, 'L’hippocampe joue un rôle central dans la formation des souvenirs.', 'Institut du Cerveau']],
            ['Rome en 6 dates', 'histoire', 'arte', 'De la fondation légendaire à la chute de l’Empire d’Occident.', 600,
                ['En quelle année l’Empire romain d’Occident a-t-il pris fin ?', ['476', '1453', '800'], 0, 'En 476, Odoacre dépose le dernier empereur d’Occident, Romulus Augustule.', 'ARTE']],
            ['Comprendre le climat', 'nature', 'cnrs', 'Effet de serre, océans et cycles : les bases pour comprendre le réchauffement.', 540,
                ['Quel gaz est le principal responsable du réchauffement d’origine humaine ?', ['Le dioxygène', 'Le dioxyde de carbone', 'L’azote'], 1, 'Le CO₂ issu des énergies fossiles est le principal gaz à effet de serre émis par les activités humaines.', 'CNRS']],
            ['Les algorithmes au quotidien', 'tech', 'inria', 'Recommandations, GPS, réseaux sociaux : comment les algorithmes choisissent pour nous.', 660,
                ['Un algorithme est…', ['Une suite d’instructions pour résoudre un problème', 'Un type d’ordinateur', 'Un langage de programmation'], 0, 'Un algorithme est une suite finie d’instructions permettant de résoudre un problème.', 'Inria']],
            ['Le doute est-il utile ?', 'philo', 'philosophie-magazine', 'De Descartes à l’esprit critique : douter pour mieux penser.', 420,
                ['Quel philosophe a fait du doute une méthode ?', ['Descartes', 'Platon', 'Sartre'], 0, 'Descartes pratique le doute méthodique dans les Méditations métaphysiques.', 'Philosophie Magazine']],
        ];

        foreach ($articles as [$title, $theme, $source, $summary, $duration, [$question, $options, $correct, $explanation, $qSource]]) {
            if (Content::where('title', $title)->exists()) {
                continue;
            }
            $content = new Content([
                'title' => $title, 'summary' => $summary, 'format' => ContentFormat::Article, 'provider' => VideoProvider::None,
                'duration_seconds' => $duration, 'audience' => Audience::All, 'theme_id' => $themes[$theme],
                'source_id' => Source::where('slug', $source)->value('id'), 'author' => Source::where('slug', $source)->value('name'),
                'body' => $summary."\n\nContenu de démonstration : remplacez-le depuis le back-office.",
                'cited_sources' => [['label' => $qSource, 'url' => Source::where('slug', $source)->value('website')]],
            ]);
            $content->origin = 'admin';
            $content->save();
            $content->publish();
            $writer->syncQuiz($content, ['points' => 20, 'questions' => [['question' => $question, 'options' => $options, 'correct_option' => $correct, 'explanation' => $explanation, 'source' => $qSource]]]);
        }

        // Shorts YouTube réels + quiz de l'équipe (si YOUTUBE_API_KEY est configurée).
        $this->call(ShortsSeeder::class);
    }

    /** @param  list<string>  $themeSlugs */
    private function user(string $email, string $pseudo, ?string $name, string $birthdate, UserRole $role, array $themeSlugs, int $points, int $streak): User
    {
        $user = User::firstOrNew(['email' => $email]);
        $user->fill(['pseudo' => $pseudo, 'name' => $name, 'password' => 'motdepasse12', 'birthdate' => $birthdate]);
        $user->role = $role;
        $user->points = $points;
        $user->streak_days = $streak;
        $user->last_active_on = today();
        $user->email_verified_at = now();
        $user->save();
        $user->themes()->sync(Theme::whereIn('slug', $themeSlugs)->pluck('id'));

        return $user;
    }
}
