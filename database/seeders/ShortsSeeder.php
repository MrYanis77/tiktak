<?php

namespace Database\Seeders;

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\UserRole;
use App\Enums\VideoProvider;
use App\Models\Content;
use App\Models\Theme;
use App\Models\User;
use App\Services\ContentWriter;
use App\Services\YouTube;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use Throwable;

/**
 * Remplace les vidéos YouTube longues par des Shorts éducatifs en français,
 * chacun avec un quiz express rédigé par l'équipe (l'administrateur) à partir du contenu de la vidéo.
 *
 * php artisan db:seed --class=ShortsSeeder
 * Les métadonnées (titre, miniature, durée, chaîne) sont vérifiées auprès de l'API YouTube :
 * une vidéo supprimée, privée ou non intégrable est ignorée.
 */
class ShortsSeeder extends Seeder
{
    /**
     * youtube_id => [thème, [questions]] — question : [énoncé, [réponses], index de la bonne, explication].
     *
     * @var array<string, array{0: string, 1: list<array{0: string, 1: list<string>, 2: int, 3: string}>}>
     */
    public const SHORTS = [
        // Sciences
        'SKEI-PmFMtE' => ['sciences', [
            ['Pourquoi oublie-t-on souvent ce qu’on venait faire en changeant de pièce ?', ['La mémoire vieillit chaque jour', 'Le cerveau traite la porte comme une frontière et « range » l’épisode précédent', 'On manque d’oxygène dans le couloir'], 1, 'Pour le cerveau, une porte marque la fin d’un épisode : l’idée reste « rangée » dans le chapitre précédent (Radvansky, 2011).'],
            ['Revenir dans la pièce de départ suffit-il toujours à retrouver l’idée ?', ['Oui, toujours', 'Non, pas toujours'], 1, 'Revenir sur ses pas aide parfois, mais ne suffit pas toujours à faire revenir l’idée.'],
        ]],
        'tvJD_E4gFzY' => ['sciences', [
            ['Quelle sonde a photographié la Terre en 1990 sous la forme d’un minuscule « point bleu pâle » ?', ['Voyager 1', 'Apollo 11', 'Curiosity'], 0, 'À la demande de Carl Sagan, Voyager 1 s’est retournée une dernière fois vers la Terre : c’est le cliché « Pale Blue Dot ».'],
            ['Qui a demandé à la sonde de se retourner vers la Terre ?', ['Albert Einstein', 'Carl Sagan', 'Thomas Pesquet'], 1, 'L’astronome Carl Sagan voulait rappeler à quel point notre planète est petite et fragile.'],
        ]],
        'fu0YtpM8iks' => ['sciences', [
            ['Jupiter possède-t-elle une surface solide comme la Terre ?', ['Oui, rocheuse', 'Non, c’est une géante gazeuse sans surface solide'], 1, 'Jupiter est une géante gazeuse : la pression et la température augmentent avec la profondeur, sans sol où se poser.'],
            ['Jupiter est…', ['la plus petite planète du système solaire', 'la plus grande planète du système solaire', 'la planète la plus proche du Soleil'], 1, 'Jupiter est la plus grande planète du système solaire.'],
        ]],
        // Histoire
        'bafWk-cjvaI' => ['histoire', [
            ['À l’origine, le Coca-Cola était vendu comme…', ['un médicament contre la fatigue', 'une boisson pour sportifs', 'un produit de nettoyage'], 0, 'En 1886, à Atlanta, un pharmacien l’invente comme remède contre la fatigue, vendu en pharmacie.'],
            ['Dans quelle ville le Coca-Cola a-t-il été inventé ?', ['New York', 'Atlanta', 'Chicago'], 1, 'Atlanta, en Géorgie (États-Unis), en 1886.'],
        ]],
        '0epjy0SPRcM' => ['histoire', [
            ['Quel événement de 1453 marque, pour beaucoup d’historiens, la fin du Moyen Âge ?', ['La découverte de l’Amérique', 'La chute de Constantinople', 'La prise de la Bastille'], 1, 'En 1453, Constantinople tombe : l’Empire byzantin, héritier de Rome, disparaît après plus de mille ans.'],
        ]],
        'h3QeVJ_uKVY' => ['histoire', [
            ['Au Moyen Âge, qu’est-ce qui interrompait régulièrement le travail ordinaire ?', ['Les congés payés', 'Les dimanches et les nombreuses fêtes religieuses', 'Les week-ends de deux jours'], 1, 'Dimanches, Noël, Pâques, Pentecôte, fêtes des saints… rythmaient le calendrier — sans être des congés payés.'],
        ]],
        // Actus vérifiées
        'UBEeKtLS3wE' => ['actus', [
            ['D’après la vidéo, quelle est la fausse information la plus courante ?', ['Une info totalement inventée', 'Une vraie info sortie de son époque (vieille photo présentée comme récente)', 'Une erreur de traduction'], 1, 'Souvent, l’image est vraie mais ancienne : il faut vérifier sa date d’origine.'],
            ['Quel réflexe permet de retrouver l’origine d’une photo ?', ['La partager pour demander l’avis des autres', 'La recherche d’image inversée', 'Zoomer sur l’image'], 1, 'Une recherche d’image inversée retrouve les premières publications d’une photo et donc sa date.'],
        ]],
        'XIHaDTY5s8s' => ['actus', [
            ['Avant de partager une information, que conseille la vidéo ?', ['La partager vite avant qu’elle disparaisse', 'Se demander d’où elle vient et attendre quelques secondes', 'Ne lire que le titre'], 1, 'Vérifier la source et prendre 10 secondes de recul évite de propager une fausse nouvelle.'],
        ]],
        // Tech
        'rq1FrQYs_dg' => ['tech', [
            ['En binaire (base 2), combien font 1 + 1 ?', ['2', '10', '11'], 1, 'En base 2, on ne dispose que de 0 et 1 : 1 + 1 s’écrit 10.'],
            ['Le nombre binaire 10 correspond à quel nombre décimal ?', ['10', '2', '1'], 1, '10 en base 2 = 1 × 2 + 0 = 2 en base 10.'],
        ]],
        'vwK3r1bFrk8' => ['tech', [
            ['Combien de couches compte le modèle réseau OSI ?', ['4', '7', '10'], 1, 'Le modèle OSI décrit 7 couches, de l’application jusqu’au support physique.'],
        ]],
        // Philo
        'k8WbYVXgGbw' => ['philo', [
            ['Si l’on remplace une à une toutes les planches d’un bateau, quelle question pose l’expérience de pensée du bateau de Thésée ?', ['Est-ce encore le même bateau ?', 'Le bateau flottera-t-il encore ?', 'Combien coûtent les planches ?'], 0, 'C’est une énigme sur l’identité : qu’est-ce qui fait qu’une chose reste la même malgré le changement ?'],
            ['Quel philosophe a ajouté la variante des deux navires (un réparé, un reconstruit avec les vieilles planches) ?', ['Thomas Hobbes', 'Platon', 'Jean-Paul Sartre'], 0, 'Thomas Hobbes, dans De Corpore (1655).'],
        ]],
        // Éco
        '8b4JjExojLM' => ['eco', [
            ['Qu’est-ce que l’inflation ?', ['La hausse générale des prix : ton euro achète moins', 'La baisse des salaires', 'La hausse du nombre de magasins'], 0, 'Avec l’inflation, la même somme permet d’acheter moins de choses.'],
            ['Quel objectif d’inflation la Banque centrale européenne vise-t-elle ?', ['0 %', '2 % par an', '10 % par an'], 1, 'La BCE vise une inflation d’environ 2 % par an.'],
        ]],
        'iDuSplCOVD8' => ['eco', [
            ['En 1913, quel pays était plus riche que la France ?', ['L’Argentine', 'Le Portugal', 'La Grèce'], 0, 'L’Argentine faisait partie des pays les plus riches du monde au début du XXᵉ siècle.'],
        ]],
        // Santé
        'RCp7-h7wo-k' => ['sante', [
            ['Combien de fois environ le cœur bat-il par jour ?', ['1 000 fois', 'Plus de 100 000 fois', '10 millions de fois'], 1, 'Plus de 100 000 battements par jour, sans pause, toute la vie.'],
        ]],
        'LUvsB4PaKSA' => ['sante', [
            ['Combien de bactéries le corps humain héberge-t-il ?', ['Aucune chez une personne en bonne santé', 'À peu près autant que de cellules humaines', 'Seulement quelques centaines'], 1, 'Notre corps abrite environ autant de bactéries que de cellules humaines, surtout dans l’intestin.'],
        ]],
        // Nature
        'QBcGAGp6wLA' => ['nature', [
            ['Quel pouvoir étonnant possède l’axolotl ?', ['Il peut faire repousser ses membres', 'Il change de couleur comme un caméléon', 'Il vit plus de 300 ans'], 0, 'L’axolotl régénère ses membres, garde une apparence juvénile et respire grâce à des branchies plumeuses.'],
            ['Comment l’axolotl respire-t-il ?', ['Uniquement par la peau', 'Grâce à des branchies plumeuses', 'Avec une trompe'], 1, 'Ses branchies extérieures, en forme de plumes, lui donnent son allure si particulière.'],
        ]],
        'sSD0b6Ze1nc' => ['nature', [
            ['Combien de battements d’ailes par seconde un colibri peut-il atteindre ?', ['Environ 2', 'Environ 80', 'Environ 1 000'], 1, 'Certains colibris battent des ailes jusqu’à 80 fois par seconde, ce qui leur permet de faire du vol stationnaire.'],
        ]],
        'LqVx_uZ-bpk' => ['nature', [
            ['Que montre l’expérience sur les corbeaux ?', ['Ils oublient un visage en quelques minutes', 'Ils reconnaissent un visage jugé dangereux pendant des années et préviennent les autres', 'Ils ne distinguent pas les humains entre eux'], 1, 'Les corbeaux mémorisent les visages menaçants et transmettent cette méfiance à leurs congénères, pendant des années.'],
        ]],
        // Art
        '919ItX_4t7k' => ['art', [
            ['Qui a peint « Le Radeau de la Méduse » ?', ['Théodore Géricault', 'Claude Monet', 'Léonard de Vinci'], 0, 'Théodore Géricault, d’après le naufrage réel de la frégate La Méduse.'],
            ['Le naufrage représenté a-t-il réellement eu lieu ?', ['Oui, en 1816', 'Non, c’est une légende'], 0, 'La Méduse a fait naufrage en 1816 ; les survivants Savigny et Corréard en ont fait le récit en 1817.'],
        ]],
        'fT9SsEGy47E' => ['art', [
            ['D’après la vidéo, le célèbre tableau de Napoléon franchissant les Alpes sur un cheval cabré est-il fidèle à la réalité ?', ['Oui, c’est une reproduction exacte', 'Non, c’est une mise en scène de propagande'], 1, 'Napoléon a franchi les Alpes sur une mule, guidé par un paysan : le cheval cabré servait sa légende.'],
        ]],
    ];

    public function run(YouTube $youtube, ContentWriter $writer): void
    {
        if (! $youtube->isConfigured()) {
            $this->command?->warn('YOUTUBE_API_KEY absente : Shorts non importés.');

            return;
        }

        $admin = User::where('role', UserRole::Admin)->orderByDesc('is_super_admin')->first();
        $themes = Theme::pluck('id', 'slug');

        // Les vidéos YouTube longues sont retirées du catalogue.
        $removed = Content::where('provider', VideoProvider::YouTube)
            ->where(fn ($q) => $q->where('duration_seconds', '>', YouTube::SHORT_MAX_SECONDS)->orWhere('duration_seconds', 0))
            ->get()->each->delete()->count();

        $imported = 0;
        foreach (self::SHORTS as $id => [$theme, $questions]) {
            try {
                $video = $youtube->video($id);
            } catch (Throwable $e) {
                $this->command?->warn("{$id} ignorée : {$e->getMessage()}");

                continue;
            }
            if (! $video || ! $video['is_public'] || ! $video['embeddable'] || ! YouTube::isShort($video['duration_seconds'])) {
                $this->command?->warn("{$id} ignorée : vidéo indisponible ou trop longue.");

                continue;
            }

            $content = Content::firstOrNew(['youtube_id' => $id]);
            $content->fill([
                'title' => Str::limit(trim(preg_replace('/\s*#\S+/u', '', $video['title'])), 150, ''),
                'summary' => Str::limit(trim(preg_replace(['/https?:\S+/', '/#\S+/u'], '', $video['description'])), 500),
                'format' => ContentFormat::Video,
                'provider' => VideoProvider::YouTube,
                'thumbnail_url' => $video['thumbnail_url'],
                'duration_seconds' => $video['duration_seconds'],
                'author' => $video['channel_title'],
                'audience' => Audience::All,
                'theme_id' => $themes[$theme] ?? null,
                'comments_enabled' => true,
            ]);
            $content->origin = 'admin';
            $content->save();
            $content->publish($admin);

            // Quiz rédigé par l'équipe Tik Tak à partir du contenu de la vidéo.
            $writer->syncQuiz($content, [
                'title' => 'Quiz express',
                'points' => 20,
                'questions' => array_map(fn (array $q) => [
                    'question' => $q[0],
                    'options' => $q[1],
                    'correct_option' => $q[2],
                    'explanation' => $q[3],
                    'source' => $video['channel_title'],
                ], $questions),
            ]);
            $imported++;
        }

        $this->command?->info("Shorts : {$imported} importés avec leur quiz, {$removed} vidéos longues retirées.");
    }
}
