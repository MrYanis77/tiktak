<?php

namespace App\Services;

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\ContentStatus;
use App\Enums\VideoProvider;
use App\Models\AppSetting;
use App\Models\Content;
use App\Models\Quiz;
use App\Models\Source;
use App\Models\Theme;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Création / mise à jour d'un contenu et de son quiz, partagée par l'API mobile
 * (créateurs majeurs et mineurs) et le back-office.
 */
class ContentWriter
{
    /** Service YouTube utilisé pour compléter les métadonnées. */
    public function __construct(private readonly YouTube $youtube) {}

    /**
     * Règles de validation du quiz (clé « quiz », déjà décodée si envoyée en JSON).
     *
     * @return array<string, mixed>
     */
    public static function quizRules(bool $required = false): array
    {
        return [
            'quiz' => [$required ? 'required' : 'nullable', 'array'],
            'quiz.title' => ['nullable', 'string', 'max:150'],
            'quiz.points' => ['nullable', 'integer', 'min:0', 'max:500'],
            'quiz.questions' => ['required_with:quiz', 'array', 'min:1', 'max:10'],
            'quiz.questions.*.question' => ['required', 'string', 'min:3', 'max:255'],
            'quiz.questions.*.options' => ['required', 'array', 'min:2', 'max:4'],
            'quiz.questions.*.options.*' => ['required', 'string', 'max:120'],
            'quiz.questions.*.correct_option' => ['required', 'integer', 'min:0', 'max:3'],
            'quiz.questions.*.explanation' => ['nullable', 'string', 'max:1000'],
            'quiz.questions.*.source' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * Messages compréhensibles affichés sous les champs du formulaire de questions.
     *
     * @return array<string, string>
     */
    public static function quizMessages(): array
    {
        return [
            'quiz.questions.required_with' => 'Ajoute au moins une question.',
            'quiz.questions.min' => 'Ajoute au moins une question.',
            'quiz.questions.max' => 'Un quiz contient au plus :max questions.',
            'quiz.questions.*.question.required' => 'Écris l’énoncé de la question.',
            'quiz.questions.*.question.min' => 'L’énoncé de la question doit faire au moins 3 caractères.',
            'quiz.questions.*.question.max' => 'L’énoncé de la question doit faire au plus 255 caractères.',
            'quiz.questions.*.options.min' => 'Propose au moins 2 réponses.',
            'quiz.questions.*.options.max' => 'Propose au plus 4 réponses.',
            'quiz.questions.*.options.*.required' => 'Une réponse est vide : remplis-la ou retire-la.',
            'quiz.questions.*.options.*.max' => 'Une réponse doit faire au plus 120 caractères.',
            'quiz.questions.*.correct_option.required' => 'Indique la bonne réponse.',
            'quiz.points.max' => 'Un quiz rapporte au plus 500 points.',
        ];
    }

    /** @return array<string, mixed> */
    public static function contentRules(bool $creating, int $maxUploadMb): array
    {
        $req = $creating ? 'required' : 'sometimes';

        return [
            'title' => [$creating ? 'nullable' : 'sometimes', 'string', 'min:3', 'max:150'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'body' => ['nullable', 'string', 'max:50000'],
            'format' => ['sometimes', Rule::enum(ContentFormat::class)],
            'provider' => [$req, Rule::in(['youtube', 'upload', 'none'])],
            // En modification, la vidéo actuelle est conservée si aucun nouveau lien / fichier n'est envoyé.
            'youtube_url' => [$creating ? 'required_if:provider,youtube' : 'nullable', 'nullable', 'string', 'max:255'],
            'video' => [$creating ? 'required_if:provider,upload' : 'nullable', 'nullable', 'file', 'mimetypes:video/mp4,video/quicktime,video/webm,video/x-m4v,video/3gpp', 'max:'.($maxUploadMb * 1024)],
            'thumbnail' => ['nullable', 'image', 'max:5120'],
            'duration_seconds' => ['nullable', 'integer', 'min:0', 'max:86400'],
            'theme' => [$req, 'string', Rule::exists('themes', 'slug')],
            'source' => ['nullable', 'string', Rule::exists('sources', 'slug')],
            'audience' => [$req, Rule::enum(Audience::class)],
            'author' => ['nullable', 'string', 'max:120'],
            'cited_sources' => ['nullable', 'array', 'max:10'],
            'cited_sources.*.label' => ['required', 'string', 'max:255'],
            'cited_sources.*.url' => ['nullable', 'url:http,https', 'max:500'],
            'comments_enabled' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @param  array<string, mixed>  $data  données validées
     */
    public function save(Content $content, array $data, ?User $author, ?UploadedFile $video = null, ?UploadedFile $thumbnail = null): Content
    {
        $isNew = ! $content->exists;

        if ($author && ! $author->isAdmin()) {
            // Un mineur ne peut pas publier de contenu 18+.
            if (isset($data['audience']) && $author->maxAudience() === Audience::Teen && $data['audience'] === Audience::Adult->value) {
                throw ValidationException::withMessages(['audience' => 'Un compte mineur ne peut pas publier de contenu 18+.']);
            }
        }

        $provider = $data['provider'] ?? $content->provider?->value;

        if ($provider === 'youtube' && isset($data['youtube_url'])) {
            $this->applyYouTube($content, $data);
        } elseif ($provider === 'upload' && $video) {
            if ($content->video_path) {
                Storage::disk('public')->delete($content->video_path);
            }
            $content->provider = VideoProvider::Upload;
            $content->youtube_id = null;
            $content->video_path = $video->storeAs('videos', Str::uuid().'.'.($video->guessExtension() ?: 'mp4'), 'public');
            $content->format = ContentFormat::Video;
        } elseif ($provider === 'none') {
            $content->provider = VideoProvider::None;
            $content->format = ContentFormat::Article;
        }

        if ($thumbnail) {
            $content->thumbnail_url = Storage::disk('public')->url($thumbnail->store('thumbnails', 'public'));
        }

        $content->fill(collect($data)->only(['title', 'summary', 'body', 'author', 'cited_sources', 'comments_enabled'])->filter(fn ($v) => $v !== null)->all());
        if (array_key_exists('duration_seconds', $data) && $data['duration_seconds'] !== null && $content->provider !== VideoProvider::YouTube) {
            $content->duration_seconds = (int) $data['duration_seconds'];
        }
        if (isset($data['audience'])) {
            $content->audience = Audience::from($data['audience']);
        }
        if (isset($data['format'])) {
            $content->format = ContentFormat::from($data['format']);
        }
        if (isset($data['theme'])) {
            $content->theme_id = Theme::where('slug', $data['theme'])->value('id');
        }
        if (array_key_exists('source', $data)) {
            $content->source_id = $data['source'] ? Source::where('slug', $data['source'])->value('id') : null;
        }

        if (blank($content->title)) {
            throw ValidationException::withMessages(['title' => 'Le titre est obligatoire.']);
        }

        if ($isNew && $author) {
            $content->creator()->associate($author);
            $content->origin = $author->isAdmin() ? 'admin' : 'user';
            $content->author ??= $author->isAdmin() ? null : $author->pseudo;
        }

        // Toute modification par un créateur repasse en relecture.
        if ($author && ! $author->isAdmin()) {
            $content->status = ContentStatus::Pending;
            $content->rejection_reason = null;
        }

        DB::transaction(function () use ($content, $data) {
            $content->save();
            if (array_key_exists('quiz', $data)) {
                $this->syncQuiz($content, $data['quiz']);
            }
        });

        return $content;
    }

    /**
     * Remplace le quiz du contenu (null = suppression).
     *
     * @param  array<string, mixed>|null  $quiz
     */
    public function syncQuiz(Content $content, ?array $quiz): void
    {
        if ($quiz === null || empty($quiz['questions'])) {
            $content->quiz()->delete();

            return;
        }

        foreach ($quiz['questions'] as $i => $q) {
            if ((int) $q['correct_option'] >= count($q['options'])) {
                throw ValidationException::withMessages(["quiz.questions.{$i}.correct_option" => 'La bonne réponse doit faire partie des propositions.']);
            }
        }

        /** @var Quiz $model */
        $model = $content->quiz()->firstOrNew();
        $model->fill([
            'title' => $quiz['title'] ?? null,
            'points' => $quiz['points'] ?? (int) AppSetting::get('quiz_points'),
            'is_active' => $quiz['is_active'] ?? true,
        ]);
        $content->quiz()->save($model);

        $model->questions()->delete();
        foreach (array_values($quiz['questions']) as $i => $q) {
            $model->questions()->create([
                'question' => $q['question'],
                'options' => array_values($q['options']),
                'correct_option' => (int) $q['correct_option'],
                'explanation' => $q['explanation'] ?? null,
                'source' => $q['source'] ?? null,
                'position' => $i,
            ]);
        }
    }

    /** @param  array<string, mixed>  $data */
    private function applyYouTube(Content $content, array $data): void
    {
        $id = YouTube::extractId((string) $data['youtube_url']);
        if (! $id) {
            throw ValidationException::withMessages(['youtube_url' => 'Ce lien YouTube n’est pas valide.']);
        }

        try {
            $video = $this->youtube->video($id);
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['youtube_url' => $e->getMessage()]);
        }

        if (! $video || ! $video['is_public']) {
            throw ValidationException::withMessages(['youtube_url' => 'Cette vidéo est introuvable ou n’est pas publique.']);
        }
        if (! $video['embeddable']) {
            throw ValidationException::withMessages(['youtube_url' => 'Le propriétaire de cette vidéo n’autorise pas sa lecture dans d’autres applications.']);
        }

        $content->provider = VideoProvider::YouTube;
        $content->format = ContentFormat::Video;
        $content->youtube_id = $id;
        $content->video_path = null;
        $content->duration_seconds = $video['duration_seconds'];
        $content->thumbnail_url = $video['thumbnail_url'];
        if (blank($data['title'] ?? null) && blank($content->title)) {
            $content->title = Str::limit($video['title'], 150, '');
        }
        if (blank($data['summary'] ?? null) && blank($content->summary)) {
            $content->summary = Str::limit($video['description'], 500);
        }
        if (blank($data['author'] ?? null) && blank($content->author)) {
            $content->author = $video['channel_title'];
        }
        if (! array_key_exists('source', $data) && ! $content->source_id && $video['channel_id']) {
            $content->source_id = Source::where('youtube_channel_id', $video['channel_id'])->value('id');
        }
    }
}
